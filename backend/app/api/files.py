from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import os
import aiofiles
from pathlib import Path

from app.auth import get_current_active_user
from app.database import get_db
from app.models import Project, ProjectFile, Build, User, BuildStatus
from app.opencode import opencode_manager
from app.config import settings


router = APIRouter(prefix="/api/files", tags=["files"])


class FileCreate(BaseModel):
    path: str
    name: str
    content: Optional[str] = ""
    mime_type: Optional[str] = "text/plain"
    is_directory: bool = False
    parent_id: Optional[int] = None


class FileResponse(BaseModel):
    id: int
    path: str
    name: str
    content: Optional[str]
    mime_type: str
    size: int
    is_directory: bool
    parent_id: Optional[int]
    created_at: str
    updated_at: Optional[str]


class BuildCreate(BaseModel):
    name: str
    version: Optional[str] = None
    build_type: str
    build_command: str


class BuildResponse(BaseModel):
    id: int
    name: str
    version: Optional[str]
    status: str
    build_type: str
    output_path: Optional[str]
    logs: Optional[str]
    error_message: Optional[str]
    started_at: Optional[str]
    completed_at: Optional[str]
    created_at: str


@router.get("/{project_id}/tree", response_model=List[FileResponse])
async def get_file_tree(
    project_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
    parent_id: Optional[int] = Query(None)
):
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    query = select(ProjectFile).where(ProjectFile.project_id == project_id)
    if parent_id:
        query = query.where(ProjectFile.parent_id == parent_id)
    else:
        query = query.where(ProjectFile.parent_id.is_(None))
    
    query = query.order_by(ProjectFile.is_directory.desc(), ProjectFile.name)
    result = await db.execute(query)
    files = result.scalars().all()
    
    return [
        FileResponse(
            id=f.id,
            path=f.path,
            name=f.name,
            content=f.content if not f.is_directory else None,
            mime_type=f.mime_type,
            size=f.size,
            is_directory=f.is_directory,
            parent_id=f.parent_id,
            created_at=f.created_at.isoformat(),
            updated_at=f.updated_at.isoformat() if f.updated_at else None
        )
        for f in files
    ]


@router.get("/{project_id}/{file_id}", response_model=FileResponse)
async def get_file(
    project_id: int,
    file_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    result = await db.execute(
        select(ProjectFile).where(ProjectFile.id == file_id, ProjectFile.project_id == project_id)
    )
    file = result.scalar_one_or_none()
    
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    
    return FileResponse(
        id=file.id,
        path=file.path,
        name=file.name,
        content=file.content if not file.is_directory else None,
        mime_type=file.mime_type,
        size=file.size,
        is_directory=file.is_directory,
        parent_id=file.parent_id,
        created_at=file.created_at.isoformat(),
        updated_at=file.updated_at.isoformat() if file.updated_at else None
    )


@router.post("/{project_id}", response_model=FileResponse)
async def create_file(
    project_id: int,
    file_data: FileCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    # Validate parent if provided
    if file_data.parent_id:
        parent = await db.execute(
            select(ProjectFile).where(ProjectFile.id == file_data.parent_id, ProjectFile.project_id == project_id)
        )
        if not parent.scalar_one_or_none():
            raise HTTPException(status_code=404, detail="Parent directory not found")
    
    # Build full path
    full_path = file_data.path
    if not full_path.startswith("/"):
        full_path = "/" + full_path
    
    file = ProjectFile(
        project_id=project_id,
        path=full_path,
        name=file_data.name,
        content=file_data.content if not file_data.is_directory else None,
        mime_type=file_data.mime_type,
        size=len(file_data.content) if file_data.content else 0,
        is_directory=file_data.is_directory,
        parent_id=file_data.parent_id
    )
    db.add(file)
    await db.commit()
    await db.refresh(file)
    
    # Also write to filesystem via OpenCode
    session = opencode_manager.get_session(f"project_{project_id}")
    if session and session.status == "running" and not file_data.is_directory:
        await opencode_manager.write_file(session.id, full_path.lstrip("/"), file_data.content or "")
    
    return FileResponse(
        id=file.id,
        path=file.path,
        name=file.name,
        content=file.content,
        mime_type=file.mime_type,
        size=file.size,
        is_directory=file.is_directory,
        parent_id=file.parent_id,
        created_at=file.created_at.isoformat(),
        updated_at=file.updated_at.isoformat() if file.updated_at else None
    )


@router.patch("/{project_id}/{file_id}", response_model=FileResponse)
async def update_file(
    project_id: int,
    file_id: int,
    file_data: FileCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    result = await db.execute(
        select(ProjectFile).where(ProjectFile.id == file_id, ProjectFile.project_id == project_id)
    )
    file = result.scalar_one_or_none()
    
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    
    if file.is_directory:
        raise HTTPException(status_code=400, detail="Cannot update directory content")
    
    file.content = file_data.content
    file.size = len(file_data.content) if file_data.content else 0
    file.mime_type = file_data.mime_type
    file.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(file)
    
    # Update filesystem
    session = opencode_manager.get_session(f"project_{project_id}")
    if session and session.status == "running":
        await opencode_manager.write_file(session.id, file.path.lstrip("/"), file_data.content or "")
    
    return FileResponse(
        id=file.id,
        path=file.path,
        name=file.name,
        content=file.content,
        mime_type=file.mime_type,
        size=file.size,
        is_directory=file.is_directory,
        parent_id=file.parent_id,
        created_at=file.created_at.isoformat(),
        updated_at=file.updated_at.isoformat() if file.updated_at else None
    )


@router.delete("/{project_id}/{file_id}")
async def delete_file(
    project_id: int,
    file_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
    confirm: bool = Query(False)
):
    if not confirm:
        raise HTTPException(status_code=400, detail="Deletion requires confirmation. Set confirm=true")
    
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    result = await db.execute(
        select(ProjectFile).where(ProjectFile.id == file_id, ProjectFile.project_id == project_id)
    )
    file = result.scalar_one_or_none()
    
    if not file:
        raise HTTPException(status_code=404, detail="File not found")
    
    # Delete recursively if directory
    if file.is_directory:
        await delete_directory_recursive(db, project_id, file_id)
    else:
        await db.execute(delete(ProjectFile).where(ProjectFile.id == file_id))
    
    await db.commit()
    
    return {"message": "File deleted"}


async def delete_directory_recursive(db: AsyncSession, project_id: int, dir_id: int):
    # Get all children
    result = await db.execute(
        select(ProjectFile).where(ProjectFile.parent_id == dir_id, ProjectFile.project_id == project_id)
    )
    children = result.scalars().all()
    
    for child in children:
        if child.is_directory:
            await delete_directory_recursive(db, project_id, child.id)
        else:
            await db.execute(delete(ProjectFile).where(ProjectFile.id == child.id))
    
    await db.execute(delete(ProjectFile).where(ProjectFile.id == dir_id))


@router.post("/{project_id}/upload")
async def upload_file(
    project_id: int,
    file: UploadFile = File(...),
    parent_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    content = await file.read()
    
    # Determine mime type
    mime_type = file.content_type or "application/octet-stream"
    is_text = mime_type.startswith("text/") or mime_type in ["application/json", "application/javascript"]
    
    file_record = ProjectFile(
        project_id=project_id,
        path=f"/{file.filename}",
        name=file.filename,
        content=content.decode() if is_text else None,
        mime_type=mime_type,
        size=len(content),
        is_directory=False,
        parent_id=parent_id
    )
    db.add(file_record)
    await db.commit()
    await db.refresh(file_record)
    
    # Save to filesystem
    session = opencode_manager.get_session(f"project_{project_id}")
    if session and session.status == "running":
        if is_text:
            await opencode_manager.write_file(session.id, file.filename, content.decode())
        else:
            # For binary files, write via bash
            await opencode_manager.execute_tool(session.id, "bash", {
                "command": f"mkdir -p $(dirname '{file.filename}') && cat > '{file.filename}'"
            })
    
    return FileResponse(
        id=file_record.id,
        path=file_record.path,
        name=file_record.name,
        content=file_record.content,
        mime_type=file_record.mime_type,
        size=file_record.size,
        is_directory=file_record.is_directory,
        parent_id=file_record.parent_id,
        created_at=file_record.created_at.isoformat(),
        updated_at=file_record.updated_at.isoformat() if file_record.updated_at else None
    )


# Build endpoints
@router.get("/{project_id}/builds", response_model=List[BuildResponse])
async def list_builds(
    project_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    result = await db.execute(
        select(Build).where(Build.project_id == project_id).order_by(Build.created_at.desc())
    )
    builds = result.scalars().all()
    
    return [
        BuildResponse(
            id=b.id,
            name=b.name,
            version=b.version,
            status=b.status.value,
            build_type=b.build_type,
            output_path=b.output_path,
            logs=b.logs,
            error_message=b.error_message,
            started_at=b.started_at.isoformat() if b.started_at else None,
            completed_at=b.completed_at.isoformat() if b.completed_at else None,
            created_at=b.created_at.isoformat()
        )
        for b in builds
    ]


@router.post("/{project_id}/builds", response_model=BuildResponse)
async def create_build(
    project_id: int,
    build_data: BuildCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    build = Build(
        project_id=project_id,
        name=build_data.name,
        version=build_data.version,
        build_type=build_data.build_type,
        status=BuildStatus.PENDING
    )
    db.add(build)
    await db.commit()
    await db.refresh(build)
    
    # Execute build asynchronously
    asyncio.create_task(execute_build(build.id, build_data.build_command, project_id))
    
    return BuildResponse(
        id=build.id,
        name=build.name,
        version=build.version,
        status=build.status.value,
        build_type=build.build_type,
        output_path=build.output_path,
        logs=build.logs,
        error_message=build.error_message,
        started_at=build.started_at.isoformat() if build.started_at else None,
        completed_at=build.completed_at.isoformat() if build.completed_at else None,
        created_at=build.created_at.isoformat()
    )


async def execute_build(build_id: int, command: str, project_id: int):
    from app.database import AsyncSessionLocal
    
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Build).where(Build.id == build_id))
        build = result.scalar_one_or_none()
        if not build:
            return
        
        build.status = BuildStatus.BUILDING
        build.started_at = datetime.utcnow()
        await db.commit()
        
        session = opencode_manager.get_session(f"project_{project_id}")
        if not session:
            session = await opencode_manager.create_session(f"project_{project_id}")
            await opencode_manager.start_session(session.id)
        
        try:
            result = await opencode_manager.run_build(session.id, command)
            
            build.logs = result.get("stdout", "") + "\n" + result.get("stderr", "")
            
            if result["success"]:
                build.status = BuildStatus.SUCCESS
                # Try to find output file
                build.output_path = f"./build/{build.name}"
            else:
                build.status = BuildStatus.FAILED
                build.error_message = result.get("stderr", "Build failed")
        except Exception as e:
            build.status = BuildStatus.FAILED
            build.error_message = str(e)
        
        build.completed_at = datetime.utcnow()
        await db.commit()