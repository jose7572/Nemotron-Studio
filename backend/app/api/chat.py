from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from typing import Optional, List, AsyncGenerator
from datetime import datetime
import json
import asyncio

from app.auth import get_current_active_user
from app.database import get_db
from app.models import Project, Agent, ChatMessage, Task, User, AgentStatus, TaskStatus
from app.nemotron_client import NemotronClient, get_agent_system_prompt
from app.opencode import opencode_manager
from app.config import settings


router = APIRouter(prefix="/api/chat", tags=["chat"])


class ChatMessageCreate(BaseModel):
    project_id: int
    agent_id: Optional[int] = None
    content: str
    metadata: Optional[dict] = {}


class ChatMessageResponse(BaseModel):
    id: int
    role: str
    content: str
    metadata: dict
    agent_id: Optional[int]
    created_at: str


class ChatCompletionRequest(BaseModel):
    project_id: int
    agent_id: Optional[int] = None
    message: str
    stream: bool = True
    temperature: float = 0.7
    max_tokens: int = 4096


@router.post("/completion")
async def chat_completion(
    request: ChatCompletionRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    # Verify project access
    project = await db.execute(
        select(Project).where(Project.id == request.project_id, Project.owner_id == current_user.id)
    )
    project = project.scalar_one_or_none()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    
    # Get agent if specified
    agent = None
    if request.agent_id:
        agent_result = await db.execute(
            select(Agent).where(Agent.id == request.agent_id, Agent.project_id == request.project_id)
        )
        agent = agent_result.scalar_one_or_none()
        if not agent:
            raise HTTPException(status_code=404, detail="Agent not found")
    
    # Get chat history
    history_result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.project_id == request.project_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(20)
    )
    history = list(reversed(history_result.scalars().all()))
    
    # Build messages for Nemotron
    messages = []
    
    # System prompt
    if agent:
        messages.append({"role": "system", "content": agent.system_prompt or get_agent_system_prompt(agent.agent_type.value)})
    else:
        messages.append({"role": "system", "content": get_agent_system_prompt("director")})
    
    # Add history
    for msg in history:
        messages.append({"role": msg.role, "content": msg.content})
    
    # Add current message
    messages.append({"role": "user", "content": request.message})
    
    # Save user message
    user_msg = ChatMessage(
        user_id=current_user.id,
        project_id=request.project_id,
        agent_id=request.agent_id,
        role="user",
        content=request.message,
        metadata=request.metadata or {}
    )
    db.add(user_msg)
    await db.commit()
    
    if request.stream:
        return StreamingResponse(
            stream_chat_response(messages, request, current_user, db, agent),
            media_type="text/event-stream"
        )
    else:
        return await non_stream_chat_response(messages, request, current_user, db, agent)


async def stream_chat_response(
    messages: List[dict],
    request: ChatCompletionRequest,
    current_user: User,
    db: AsyncSession,
    agent: Optional[Agent]
) -> AsyncGenerator[str, None]:
    """Stream chat response from Nemotron"""
    full_response = ""
    
    try:
        async with NemotronClient() as client:
            async for chunk in client.chat_completion_stream(
                messages=messages,
                temperature=request.temperature,
                max_tokens=request.max_tokens
            ):
                full_response += chunk
                yield f"data: {json.dumps({'content': chunk, 'done': False})}\n\n"
        
        # Save assistant message
        assistant_msg = ChatMessage(
            user_id=current_user.id,
            project_id=request.project_id,
            agent_id=request.agent_id,
            role="assistant",
            content=full_response,
            metadata={"agent_type": agent.agent_type.value if agent else "director"}
        )
        db.add(assistant_msg)
        await db.commit()
        
        yield f"data: {json.dumps({'content': '', 'done': True, 'message_id': assistant_msg.id})}\n\n"
        
    except Exception as e:
        yield f"data: {json.dumps({'error': str(e), 'done': True})}\n\n"


async def non_stream_chat_response(
    messages: List[dict],
    request: ChatCompletionRequest,
    current_user: User,
    db: AsyncSession,
    agent: Optional[Agent]
):
    """Non-streaming chat response"""
    try:
        async with NemotronClient() as client:
            response = await client.chat_completion(
                messages=messages,
                temperature=request.temperature,
                max_tokens=request.max_tokens,
                stream=False
            )
        
        content = response["choices"][0]["message"]["content"]
        
        # Save assistant message
        assistant_msg = ChatMessage(
            user_id=current_user.id,
            project_id=request.project_id,
            agent_id=request.agent_id,
            role="assistant",
            content=content,
            metadata={"agent_type": agent.agent_type.value if agent else "director"}
        )
        db.add(assistant_msg)
        await db.commit()
        await db.refresh(assistant_msg)
        
        return {
            "content": content,
            "message_id": assistant_msg.id,
            "model": settings.NEMOTRON_MODEL
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{project_id}/history", response_model=List[ChatMessageResponse])
async def get_chat_history(
    project_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
    limit: int = Query(50, le=200),
    offset: int = 0
):
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.project_id == project_id)
        .order_by(ChatMessage.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    messages = list(reversed(result.scalars().all()))
    
    return [
        ChatMessageResponse(
            id=m.id,
            role=m.role,
            content=m.content,
            metadata=m.message_metadata,
            agent_id=m.agent_id,
            created_at=m.created_at.isoformat()
        )
        for m in messages
    ]


@router.post("/{project_id}/delegate")
async def delegate_task(
    project_id: int,
    agent_id: int,
    task_description: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Delegate a task to an agent via the Director"""
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    # Get target agent
    agent_result = await db.execute(
        select(Agent).where(Agent.id == agent_id, Agent.project_id == project_id)
    )
    agent = agent_result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    
    # Get director agent
    director_result = await db.execute(
        select(Agent).where(Agent.project_id == project_id, Agent.agent_type == "director")
    )
    director = director_result.scalar_one_or_none()
    
    # Create delegation prompt
    delegation_prompt = f"""
    As the Director, delegate the following task to {agent.name} ({agent.agent_type.value}):
    
    Task: {task_description}
    
    Provide clear instructions, context, and expected deliverables for this agent.
    """
    
    # Get director's delegation message
    messages = [
        {"role": "system", "content": director.system_prompt if director else get_agent_system_prompt("director")},
        {"role": "user", "content": delegation_prompt}
    ]
    
    async with NemotronClient() as client:
        response = await client.chat_completion(messages=messages, stream=False)
    
    delegation_content = response["choices"][0]["message"]["content"]
    
    # Create task
    task = Task(
        project_id=project_id,
        agent_id=agent_id,
        title=f"Delegated: {task_description[:50]}...",
        description=delegation_content,
        status=TaskStatus.PENDING,
        input_data={"delegated_by": "director", "original_request": task_description}
    )
    db.add(task)
    
    # Update agent status
    agent.status = AgentStatus.WORKING
    agent.current_task_id = task.id
    
    await db.commit()
    await db.refresh(task)
    
    # Send to OpenCode for execution
    session = opencode_manager.get_session(f"project_{project_id}")
    if session and session.status == "running":
        # This would trigger the agent to start working via OpenCode
        pass
    
    return {
        "task_id": task.id,
        "delegation": delegation_content,
        "agent": agent.name
    }


@router.post("/{project_id}/agents/{agent_id}/execute")
async def execute_agent_task(
    project_id: int,
    agent_id: int,
    task_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Execute a task with the specified agent via OpenCode"""
    project = await db.execute(
        select(Project).where(Project.id == project_id, Project.owner_id == current_user.id)
    )
    if not project.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Project not found")
    
    task_result = await db.execute(
        select(Task).where(Task.id == task_id, Task.project_id == project_id, Task.agent_id == agent_id)
    )
    task = task_result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    agent_result = await db.execute(
        select(Agent).where(Agent.id == agent_id, Agent.project_id == project_id)
    )
    agent = agent_result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    
    # Update task status
    task.status = TaskStatus.IN_PROGRESS
    task.started_at = datetime.utcnow()
    agent.status = AgentStatus.WORKING
    agent.current_task_id = task_id
    await db.commit()
    
    # Execute via OpenCode
    session = opencode_manager.get_session(f"project_{project_id}")
    if not session:
        session = await opencode_manager.create_session(f"project_{project_id}")
        await opencode_manager.start_session(session.id)
    
    # Build prompt for agent
    prompt = f"""
    You are {agent.name}, a {agent.agent_type.value}.
    {agent.system_prompt}
    
    Task: {task.title}
    Description: {task.description}
    Input Data: {json.dumps(task.input_data, indent=2)}
    
    Execute this task and provide the results.
    """
    
    # Send to OpenCode
    result = await opencode_manager.send_chat(session.id, prompt, agent.agent_type.value)
    
    # Collect response
    full_response = ""
    async for chunk in result:
        full_response += chunk
    
    # Update task with output
    task.status = TaskStatus.COMPLETED
    task.completed_at = datetime.utcnow()
    task.output_data = {"response": full_response}
    agent.status = AgentStatus.IDLE
    agent.current_task_id = None
    await db.commit()
    
    return {
        "task_id": task.id,
        "status": task.status.value,
        "output": task.output_data
    }