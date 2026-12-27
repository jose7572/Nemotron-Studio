import asyncio
import json
import os
import subprocess
import uuid
from typing import Dict, List, Any, Optional, AsyncGenerator
from pathlib import Path
from dataclasses import dataclass, asdict
from loguru import logger
from app.config import settings


@dataclass
class OpenCodeSession:
    id: str
    project_path: str
    status: str  # running, stopped, error
    process: Optional[asyncio.subprocess.Process] = None
    output_buffer: List[str] = None
    
    def __post_init__(self):
        if self.output_buffer is None:
            self.output_buffer = []


@dataclass
class OpenCodeCommand:
    type: str  # chat, tool, file, build, terminal
    payload: Dict[str, Any]
    request_id: str


class OpenCodeManager:
    def __init__(self):
        self.sessions: Dict[str, OpenCodeSession] = {}
        self.workspace_root = Path(settings.OPENCODE_WORKSPACE)
    
    async def create_session(self, project_path: str) -> OpenCodeSession:
        """Create a new OpenCode session for a project"""
        session_id = str(uuid.uuid4())[:8]
        full_path = self.workspace_root / project_path
        full_path.mkdir(parents=True, exist_ok=True)
        
        session = OpenCodeSession(
            id=session_id,
            project_path=str(full_path),
            status="created"
        )
        self.sessions[session_id] = session
        logger.info(f"Created OpenCode session {session_id} for {full_path}")
        return session
    
    async def start_session(self, session_id: str) -> bool:
        """Start OpenCode server process for a session"""
        session = self.sessions.get(session_id)
        if not session:
            raise ValueError(f"Session {session_id} not found")
        
        if session.status == "running":
            return True
        
        try:
            # Start OpenCode in headless/server mode
            env = os.environ.copy()
            env["OPENCODE_WORKSPACE"] = session.project_path
            
            session.process = await asyncio.create_subprocess_exec(
                "opencode", "serve",
                "--workspace", session.project_path,
                "--port", "0",  # Random port
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                env=env
            )
            
            session.status = "running"
            # Start output reader
            asyncio.create_task(self._read_output(session))
            logger.info(f"Started OpenCode session {session_id}")
            return True
        except Exception as e:
            session.status = "error"
            logger.error(f"Failed to start OpenCode session {session_id}: {e}")
            return False
    
    async def _read_output(self, session: OpenCodeSession):
        """Read stdout/stderr from OpenCode process"""
        if not session.process:
            return
        
        async def read_stream(stream, prefix):
            while True:
                line = await stream.readline()
                if not line:
                    break
                decoded = line.decode().strip()
                session.output_buffer.append(f"[{prefix}] {decoded}")
                if len(session.output_buffer) > 1000:
                    session.output_buffer = session.output_buffer[-1000:]
        
        await asyncio.gather(
            read_stream(session.process.stdout, "OUT"),
            read_stream(session.process.stderr, "ERR")
        )
    
    async def send_chat(self, session_id: str, message: str, agent: str = None) -> AsyncGenerator[str, None]:
        """Send chat message to OpenCode session"""
        session = self.sessions.get(session_id)
        if not session or session.status != "running":
            raise ValueError(f"Session {session_id} not running")
        
        # Use opencode CLI to send message
        cmd = ["opencode", "chat", "--session", session_id, message]
        if agent:
            cmd.extend(["--agent", agent])
        
        process = await asyncio.create_subprocess_exec(
            *cmd,
            cwd=session.project_path,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        
        async for line in process.stdout:
            yield line.decode()
        
        await process.wait()
    
    async def execute_tool(self, session_id: str, tool: str, params: Dict[str, Any]) -> Dict[str, Any]:
        """Execute an OpenCode tool"""
        session = self.sessions.get(session_id)
        if not session:
            raise ValueError(f"Session {session_id} not found")
        
        # Map tools to opencode commands
        tool_commands = {
            "read": ["opencode", "tool", "read", "--path", params.get("path", "")],
            "write": ["opencode", "tool", "write", "--path", params.get("path", ""), "--content", params.get("content", "")],
            "edit": ["opencode", "tool", "edit", "--path", params.get("path", ""), "--old", params.get("old_string", ""), "--new", params.get("new_string", "")],
            "list": ["opencode", "tool", "list", "--path", params.get("path", ".")],
            "glob": ["opencode", "tool", "glob", "--pattern", params.get("pattern", "**/*")],
            "grep": ["opencode", "tool", "grep", "--pattern", params.get("pattern", ""), "--path", params.get("path", ".")],
            "bash": ["opencode", "tool", "bash", "--command", params.get("command", "")],
            "task": ["opencode", "tool", "task", "--description", params.get("description", ""), "--prompt", params.get("prompt", "")],
        }
        
        if tool not in tool_commands:
            raise ValueError(f"Unknown tool: {tool}")
        
        cmd = tool_commands[tool]
        process = await asyncio.create_subprocess_exec(
            *cmd,
            cwd=session.project_path,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE
        )
        
        stdout, stderr = await process.communicate()
        return {
            "success": process.returncode == 0,
            "stdout": stdout.decode(),
            "stderr": stderr.decode(),
            "returncode": process.returncode
        }
    
    async def get_file_tree(self, session_id: str, path: str = ".") -> Dict[str, Any]:
        """Get file tree for project"""
        return await self.execute_tool(session_id, "list", {"path": path})
    
    async def read_file(self, session_id: str, path: str) -> Dict[str, Any]:
        """Read a file"""
        return await self.execute_tool(session_id, "read", {"path": path})
    
    async def write_file(self, session_id: str, path: str, content: str) -> Dict[str, Any]:
        """Write a file"""
        return await self.execute_tool(session_id, "write", {"path": path, "content": content})
    
    async def run_build(self, session_id: str, build_command: str) -> Dict[str, Any]:
        """Run a build command"""
        return await self.execute_tool(session_id, "bash", {"command": build_command})
    
    async def stop_session(self, session_id: str):
        """Stop OpenCode session"""
        session = self.sessions.get(session_id)
        if not session:
            return
        
        if session.process:
            session.process.terminate()
            await session.process.wait()
        
        session.status = "stopped"
        logger.info(f"Stopped OpenCode session {session_id}")
    
    async def delete_session(self, session_id: str):
        """Delete OpenCode session"""
        await self.stop_session(session_id)
        self.sessions.pop(session_id, None)
        logger.info(f"Deleted OpenCode session {session_id}")
    
    def get_session(self, session_id: str) -> Optional[OpenCodeSession]:
        return self.sessions.get(session_id)
    
    def list_sessions(self) -> List[OpenCodeSession]:
        return list(self.sessions.values())


# Global instance
opencode_manager = OpenCodeManager()