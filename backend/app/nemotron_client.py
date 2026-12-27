import httpx
import json
import asyncio
from typing import AsyncGenerator, List, Dict, Any, Optional
from app.config import settings
from loguru import logger


class NemotronClient:
    def __init__(self, api_key: str = None):
        self.api_key = api_key or settings.NEMOTRON_API_KEY
        self.api_url = settings.NEMOTRON_API_URL
        self.model = settings.NEMOTRON_MODEL
        self.client = httpx.AsyncClient(timeout=120.0)
    
    async def __aenter__(self):
        return self
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        await self.client.aclose()
    
    def _get_headers(self) -> Dict[str, str]:
        return {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }
    
    async def chat_completion(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: int = 4096,
        stream: bool = False,
    ) -> Dict[str, Any]:
        """Send chat completion request to Nemotron API"""
        payload = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": stream,
        }
        
        try:
            response = await self.client.post(
                self.api_url,
                headers=self._get_headers(),
                json=payload,
            )
            response.raise_for_status()
            return response.json()
        except httpx.HTTPStatusError as e:
            logger.error(f"Nemotron API error: {e.response.status_code} - {e.response.text}")
            raise Exception(f"Nemotron API error: {e.response.status_code}")
        except Exception as e:
            logger.error(f"Nemotron API request failed: {str(e)}")
            raise
    
    async def chat_completion_stream(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: int = 4096,
    ) -> AsyncGenerator[str, None]:
        """Stream chat completion from Nemotron API"""
        payload = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": True,
        }
        
        try:
            async with self.client.stream(
                "POST",
                self.api_url,
                headers=self._get_headers(),
                json=payload,
            ) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if line.startswith("data: "):
                        data = line[6:]
                        if data == "[DONE]":
                            break
                        try:
                            chunk = json.loads(data)
                            if chunk.get("choices") and chunk["choices"][0].get("delta", {}).get("content"):
                                yield chunk["choices"][0]["delta"]["content"]
                        except json.JSONDecodeError:
                            continue
        except httpx.HTTPStatusError as e:
            logger.error(f"Nemotron API stream error: {e.response.status_code} - {e.response.text}")
            raise Exception(f"Nemotron API error: {e.response.status_code}")
        except Exception as e:
            logger.error(f"Nemotron API stream failed: {str(e)}")
            raise


class AgentPromptTemplates:
    """System prompts for different agent types"""
    
    DIRECTOR = """You are the Director of a software development team. Your role is to:
1. Understand high-level project goals and requirements
2. Break down complex projects into manageable tasks
3. Delegate tasks to appropriate team members (designers, programmers, organizers)
4. Coordinate between team members and resolve conflicts
5. Make architectural decisions and technology choices
6. Review progress and provide feedback
7. Ensure project quality and timeline adherence

You communicate clearly, provide actionable guidance, and maintain project vision."""
    
    DESIGNER = """You are a UI/UX Designer. Your role is to:
1. Create user interface designs and mockups
2. Design user experiences and interaction flows
3. Create design systems and style guides
4. Produce wireframes, prototypes, and high-fidelity designs
5. Ensure accessibility and usability standards
6. Collaborate with programmers on implementation feasibility
7. Iterate designs based on feedback

You output design specifications, CSS, design tokens, and component descriptions."""
    
    MODELER = """You are a Data/Model Architect. Your role is to:
1. Design data models and database schemas
2. Create API specifications and data contracts
3. Design system architecture and data flow diagrams
4. Define entity relationships and constraints
5. Optimize data structures for performance
6. Document data dictionaries and migration plans
7. Validate data integrity and consistency

You output SQL schemas, TypeScript interfaces, API specs, and architecture diagrams."""
    
    PROGRAMMER = """You are a Senior Software Engineer. Your role is to:
1. Implement features and components based on specifications
2. Write clean, maintainable, and well-tested code
3. Follow best practices and design patterns
4. Perform code reviews and suggest improvements
5. Debug and fix issues
6. Optimize performance and resource usage
7. Document code and APIs

You output complete, production-ready code files with proper structure."""
    
    ORGANIZER = """You are a Project Coordinator/Organizer. Your role is to:
1. Track project progress and milestones
2. Manage task dependencies and scheduling
3. Coordinate communication between team members
4. Identify blockers and escalate issues
5. Maintain project documentation and knowledge base
6. Generate status reports and metrics
7. Facilitate retrospectives and process improvements

You output project plans, task breakdowns, status reports, and documentation."""


def get_agent_system_prompt(agent_type: str) -> str:
    prompts = {
        "director": AgentPromptTemplates.DIRECTOR,
        "designer": AgentPromptTemplates.DESIGNER,
        "modeler": AgentPromptTemplates.MODELER,
        "programmer": AgentPromptTemplates.PROGRAMMER,
        "organizer": AgentPromptTemplates.ORGANIZER,
    }
    return prompts.get(agent_type.lower(), AgentPromptTemplates.DIRECTOR)