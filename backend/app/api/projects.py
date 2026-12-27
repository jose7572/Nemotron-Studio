from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from app.auth import get_current_active_user
from app.database import get_db
from app.models import Project, Agent, Task, ChatMessage, Build, ProjectFile, User, AgentType, AgentStatus, TaskStatus, ProjectStatus, BuildStatus
from app.opencode import opencode_manager
import json


router = APIRouter(prefix="/api/projects", tags=["projects"])


class ProjectCreate(BaseModel):
    name: str
    description: Optional[str] = None
    settings: Optional[dict] = {}


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    settings: Optional[dict] = None


class ProjectResponse(BaseModel):
    id: int
    name: str
    description: Optional[str]
    status: str
    settings: dict
    created_at: str
    updated_at: Optional[str]
    agent_count: int = 0
    task_count: int = 0


class AgentCreate(BaseModel):
    name: str
    agent_type: str
    description: Optional[str] = None
    system_prompt: Optional[str] = None
    configuration: Optional[dict] = {}


class AgentResponse(BaseModel):
    id: int
    name: str
    agent_type: str
    description: Optional[str]
    status: str
    current_task_id: Optional[int]
    configuration: dict
    created_at: str
    updated_at: Optional[str]


class TaskCreate(BaseModel):
    title: str
    description: Optional[str] = None
    agent_id: Optional[int] = None
    priority: int = 0
    input_data: Optional[dict] = {}


class TaskResponse(BaseModel):
    id: int
    title: str
    description: Optional[str]
    status: str
    priority: int
    agent_id: Optional[int]
    input_data: dict
    output_data: dict
    error_message: Optional[str]
    started_at: Optional[str]
    completed_at: Optional[str]
    created_at: str
    updated_at: Optional[str]


@router.post("", response_model=ProjectResponse)
async def create_project(
    project_data: ProjectCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    project = Project(
        owner_id=current_user.id,
        name=project_data.name,
        description=project_data.description,
        settings=project_data.settings or {}
    )
    db.add(project)
    await db.commit()
    await db.refresh(project)
    
    # Create default agents
    default_agents = [
        {"name": "Director", "type": AgentType.DIRECTOR, "desc": "Project director and coordinator"},
        {"name": "UI Designer", "type": AgentType.DESIGNER, "desc": "UI/UX designer"},
        {"name": "Model Architect", "type": AgentType.MODELER, "desc": "Data model and architecture designer"},
        {"name": "Backend Developer", "type": AgentType.PROGRAMMER, "desc": "Backend programmer"},
        {"name": "Frontend Developer", "type": AgentType.PROGRAMMER, "desc": "Frontend programmer"},
        {"name": "Project Organizer", "type": AgentType.ORGANIZER, "desc": "Project organizer and tracker"},
        {"name": "DevOps Organizer", "type": AgentType.ORGANIZER, "desc": "DevOps and build organizer"},
    ]
    
    from app.nemotron_client import get_agent_system_prompt
    
    for i, agent_info in enumerate(default_agents):
        agent = Agent(
            project_id=project.id,
            name=agent_info["name"],
            agent_type=agent_info["type"],
            description=agent_info["desc"],
            system_prompt=get_agent_system_prompt(agent_info["type"].value),
            status=AgentStatus.IDLE
        )
        db.add(agent)
    
    await db.commit()
    
    # Create OpenCode session
    await opencode_manager.create_session(f"project_{project.id}")
    
    return ProjectResponse(
        id=project.id,
        name=project.name,
        description=project.description,
        status=project.status.value,
        settings=project.settings,
        created_at=project.created_at.isoformat(),
        updated_at=project.updated_at.isoformat() if project.updated_at else None,
        agent_count=7,
        task_count=0
    )


@router.get("", response_model=List[ProjectResponse])
async def list_projects(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
    status: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 50
):
    query = select(Project).where(Project.owner_id == current_user.id)
    
    if status:
        query = query.where(Project.status == ProjectStatus(status))
    
    query = query.order_by(Project.updated_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    projects = result.scalars().all()
    
    response = []
    for p in projects:
        # Count agents and tasks
        agent_count = await db.execute(select(func.count(Agent.id)).where(Agent.project_id == p.id))
        task_count = await db.execute(select(func.count(Task.id)).where(Task.project_id == p.id))
        
        response.append(ProjectResponse(
            id=p.id,
            name=p.name,
            description=p.description,
            status=p.status.value,
            settings=p.settings,
            created_at=p.created_at.isoformat(),
            updated_at=p.updated_at.isoformat() if p.updated_at else None,
            agent_count=agent_count.scalar() or 0,
            task_count=task_count.scalar() or 0
        ))
    
    return response


@router.get("/{project_id}", response_model=ProjectResponse)
async def get_project(
    project_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    project = result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    
    agent_count = await db.execute(select(func.count(Agent.id)).where(Agent.project_id == project.id))
    task_count = await db.execute(select(func.count(Task.id)).where(Task.project_id == project.id))
    
    return ProjectResponse(
        id=project.id,
        name=project.name,
        description=project.description,
        status=project.status.value,
        settings=project.settings,
        created_at=project.created_at.isoformat(),
        updated_at=project.updated_at.isoformat() if project.updated_at else None,
        agent_count=agent_count.scalar() or 0,
        task_count=task_count.scalar() or 0
    )


@router.patch("/{project_id}", response_model=ProjectResponse)
async def update_project(
    project_id: int,
    project_data: ProjectUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    project = result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    
    update_data = project_data.dict(exclude_unset=True)
    for field, value in update_data.items():
        if field == "status" and value:
            value = ProjectStatus(value)
        setattr(project, field, value)
    
    project.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(project)
    
    return ProjectResponse(
        id=project.id,
        name=project.name,
        description=project.description,
        status=project.status.value,
        settings=project.settings,
        created_at=project.created_at.isoformat(),
        updated_at=project.updated_at.isoformat() if project.updated_at else None
    )


@router.delete("/{project_id}")
async def delete_project(
    project_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
    confirm: bool = Query(False, description="Confirm deletion")
):
    if not confirm:
        raise HTTPException(status_code=400, detail="Deletion requires confirmation. Set confirm=true")
    
    result = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    project = result.scalar_one_or_none()
    
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    
    # Stop OpenCode session
    await opencode_manager.stop_session(f"project_{project_id}")
    
    # Soft delete
    project.status = ProjectStatus.DELETED
    await db.commit()
    
    return {"message": "Project deleted"}


# Agent endpoints
@router.get("/{project_id}/agents", response_model=List[AgentResponse])
async def list_agents(
    project_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify project ownership
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    result = await db.execute(
        select(Agent).where(Agent.project_id == project_id).order_by(Agent.id)
    )
    agents = result.scalars().all()
    
    return [
        AgentResponse(
            id=a.id,
            name=a.name,
            agent_type=a.agent_type.value,
            description=a.description,
            status=a.status.value,
            current_task_id=a.current_task_id,
            configuration=a.configuration,
            created_at=a.created_at.isoformat(),
            updated_at=a.updated_at.isoformat() if a.updated_at else None
        )
        for a in agents
    ]


@router.post("/{project_id}/agents", response_model=AgentResponse)
async def create_agent(
    project_id: int,
    agent_data: AgentCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    try:
        agent_type = AgentType(agent_data.agent_type)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid agent type")
    
    from app.nemotron_client import get_agent_system_prompt
    
    agent = Agent(
        project_id=project_id,
        name=agent_data.name,
        agent_type=agent_type,
        description=agent_data.description,
        system_prompt=agent_data.system_prompt or get_agent_system_prompt(agent_type.value),
        configuration=agent_data.configuration or {}
    )
    db.add(agent)
    await db.commit()
    await db.refresh(agent)
    
    return AgentResponse(
        id=agent.id,
        name=agent.name,
        agent_type=agent.agent_type.value,
        description=agent.description,
        status=agent.status.value,
        current_task_id=agent.current_task_id,
        configuration=agent.configuration,
        created_at=agent.created_at.isoformat(),
        updated_at=agent.updated_at.isoformat() if agent.updated_at else None
    )


@router.patch("/{project_id}/agents/{agent_id}", response_model=AgentResponse)
async def update_agent(
    project_id: int,
    agent_id: int,
    agent_data: AgentCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Agent).where(Agent.id == agent_id, Agent.project_id == project_id)
    )
    agent = result.scalar_one_or_none()
    
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    
    update_data = agent_data.dict(exclude_unset=True)
    if "agent_type" in update_data:
        update_data["agent_type"] = AgentType(update_data["agent_type"])
    
    for field, value in update_data.items():
        setattr(agent, field, value)
    
    agent.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(agent)
    
    return AgentResponse(
        id=agent.id,
        name=agent.name,
        agent_type=agent.agent_type.value,
        description=agent.description,
        status=agent.status.value,
        current_task_id=agent.current_task_id,
        configuration=agent.configuration,
        created_at=agent.created_at.isoformat(),
        updated_at=agent.updated_at.isoformat() if agent.updated_at else None
    )


# Task endpoints
@router.get("/{project_id}/tasks", response_model=List[TaskResponse])
async def list_tasks(
    project_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
    status: Optional[str] = Query(None),
    agent_id: Optional[int] = Query(None)
):
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    query = select(Task).where(Task.project_id == project_id)
    
    if status:
        query = query.where(Task.status == TaskStatus(status))
    if agent_id:
        query = query.where(Task.agent_id == agent_id)
    
    query = query.order_by(Task.priority.desc(), Task.created_at.desc())
    result = await db.execute(query)
    tasks = result.scalars().all()
    
    return [
        TaskResponse(
            id=t.id,
            title=t.title,
            description=t.description,
            status=t.status.value,
            priority=t.priority,
            agent_id=t.agent_id,
            input_data=t.input_data,
            output_data=t.output_data,
            error_message=t.error_message,
            started_at=t.started_at.isoformat() if t.started_at else None,
            completed_at=t.completed_at.isoformat() if t.completed_at else None,
            created_at=t.created_at.isoformat(),
            updated_at=t.updated_at.isoformat() if t.updated_at else None
        )
        for t in tasks
    ]


@router.post("/{project_id}/tasks", response_model=TaskResponse)
async def create_task(
    project_id: int,
    task_data: TaskCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    if task_data.agent_id:
        agent = await db.execute(
            select(Agent).where(Agent.id == task_data.agent_id, Agent.project_id == project_id)
        )
        if not agent.scalar_one_or_none():
            raise HTTPException(status_code=404, detail="Agent not found")
    
    task = Task(
        project_id=project_id,
        agent_id=task_data.agent_id,
        title=task_data.title,
        description=task_data.description,
        priority=task_data.priority,
        input_data=task_data.input_data or {}
    )
    db.add(task)
    await db.commit()
    await db.refresh(task)
    
    return TaskResponse(
        id=task.id,
        title=task.title,
        description=task.description,
        status=task.status.value,
        priority=task.priority,
        agent_id=task.agent_id,
        input_data=task.input_data,
        output_data=task.output_data,
        error_message=task.error_message,
        started_at=task.started_at.isoformat() if task.started_at else None,
        completed_at=task.completed_at.isoformat() if task.completed_at else None,
        created_at=task.created_at.isoformat(),
        updated_at=task.updated_at.isoformat() if task.updated_at else None
    )


@router.patch("/{project_id}/tasks/{task_id}", response_model=TaskResponse)
async def update_task(
    project_id: int,
    task_id: int,
    task_data: TaskCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(Task).where(Task.id == task_id, Task.project_id == project_id)
    )
    task = result.scalar_one_or_none()
    
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    update_data = task_data.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(task, field, value)
    
    task.updated_at = datetime.utcnow()
    await db.commit()
    await db.refresh(task)
    
    return TaskResponse(
        id=task.id,
        title=task.title,
        description=task.description,
        status=task.status.value,
        priority=task.priority,
        agent_id=task.agent_id,
        input_data=task.input_data,
        output_data=task.output_data,
        error_message=task.error_message,
        started_at=task.started_at.isoformat() if task.started_at else None,
        completed_at=task.completed_at.isoformat() if task.completed_at else None,
        created_at=task.created_at.isoformat(),
        updated_at=task.updated_at.isoformat() if task.updated_at else None
    )