"""
LLM Service - LangChain-based chat supporting OpenAI, Ollama, Bedrock, and Mock providers
"""
import logging
import os
from typing import List, Dict, Optional
from abc import ABC, abstractmethod

# LangChain imports
try:
    from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
    from langchain_core.language_models.chat_models import BaseChatModel
    LANGCHAIN_AVAILABLE = True
except ImportError:
    LANGCHAIN_AVAILABLE = False

# OpenAI (primary production provider)
try:
    from langchain_openai import ChatOpenAI
    OPENAI_AVAILABLE = True
except ImportError:
    OPENAI_AVAILABLE = False

# Ollama for local development
try:
    from langchain_ollama import ChatOllama
    OLLAMA_AVAILABLE = True
except ImportError:
    OLLAMA_AVAILABLE = False

# AWS Bedrock for production
try:
    from langchain_aws import ChatBedrock
    BEDROCK_AVAILABLE = True
except ImportError:
    BEDROCK_AVAILABLE = False


class BaseLLMProvider(ABC):
    """Abstract base class for LLM providers"""
    
    @abstractmethod
    def chat(self, messages: List[Dict[str, str]], system_prompt: str) -> str:
        """Send a chat completion request"""
        pass
    
    @property
    @abstractmethod
    def model_name(self) -> str:
        """Return the model name"""
        pass


class OpenAIProvider(BaseLLMProvider):
    """
    OpenAI provider for production deployments (e.g. OpenShift/Kubernetes)

    Required env vars:
    - OPENAI_API_KEY: Your OpenAI API key
    - OPENAI_MODEL: Model name (default: gpt-4o-mini)
    """

    def __init__(
        self,
        model: str = "gpt-4o-mini",
        temperature: float = 0.7,
        max_tokens: int = 2000,
    ):
        if not OPENAI_AVAILABLE:
            raise ImportError(
                "langchain-openai not installed. Run: pip install langchain-openai"
            )

        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise ValueError("OPENAI_API_KEY environment variable is not set")

        self._model = model
        self.llm = ChatOpenAI(
            model=model,
            api_key=api_key,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    @property
    def model_name(self) -> str:
        return f"OpenAI ({self._model})"

    def chat(self, messages: List[Dict[str, str]], system_prompt: str) -> str:
        lc_messages = [SystemMessage(content=system_prompt)]

        for msg in messages:
            if msg["role"] == "user":
                lc_messages.append(HumanMessage(content=msg["content"]))
            elif msg["role"] == "assistant":
                lc_messages.append(AIMessage(content=msg["content"]))

        response = self.llm.invoke(lc_messages)
        return response.content


class OllamaProvider(BaseLLMProvider):
    """
    Ollama provider for local development with Llama 3.1
    
    Setup:
    1. Install Ollama: https://ollama.ai/
    2. Pull the model: ollama pull llama3.1
    3. Start Ollama server: ollama serve
    """
    
    def __init__(
        self, 
        model: str = "llama3.1",
        base_url: str = "http://localhost:11434",
        temperature: float = 0.7,
    ):
        if not OLLAMA_AVAILABLE:
            raise ImportError(
                "langchain-ollama not installed. Run: pip install langchain-ollama"
            )
        
        self._model = model
        self.llm = ChatOllama(
            model=model,
            base_url=base_url,
            temperature=temperature,
        )
    
    @property
    def model_name(self) -> str:
        return f"Ollama ({self._model})"
    
    def chat(self, messages: List[Dict[str, str]], system_prompt: str) -> str:
        # Convert to LangChain message format
        lc_messages = [SystemMessage(content=system_prompt)]
        
        for msg in messages:
            if msg["role"] == "user":
                lc_messages.append(HumanMessage(content=msg["content"]))
            elif msg["role"] == "assistant":
                lc_messages.append(AIMessage(content=msg["content"]))
        
        response = self.llm.invoke(lc_messages)
        return response.content


class BedrockMixtralProvider(BaseLLMProvider):
    """
    AWS Bedrock provider for production with Mixtral 8x7B
    
    Setup:
    1. Configure AWS credentials (AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)
    2. Set AWS_REGION (default: us-east-1)
    3. Ensure Mixtral model access is enabled in Bedrock console
    """
    
    def __init__(
        self,
        model_id: str = "mistral.mixtral-8x7b-instruct-v0:1",
        region: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: int = 2000,
    ):
        if not BEDROCK_AVAILABLE:
            raise ImportError(
                "langchain-aws not installed. Run: pip install langchain-aws"
            )
        
        self._model_id = model_id
        region = region or os.getenv("AWS_REGION", "us-east-1")
        
        self.llm = ChatBedrock(
            model_id=model_id,
            region_name=region,
            model_kwargs={
                "temperature": temperature,
                "max_tokens": max_tokens,
            },
        )
    
    @property
    def model_name(self) -> str:
        return f"AWS Bedrock (Mixtral 8x7B)"
    
    def chat(self, messages: List[Dict[str, str]], system_prompt: str) -> str:
        # Convert to LangChain message format
        lc_messages = [SystemMessage(content=system_prompt)]
        
        for msg in messages:
            if msg["role"] == "user":
                lc_messages.append(HumanMessage(content=msg["content"]))
            elif msg["role"] == "assistant":
                lc_messages.append(AIMessage(content=msg["content"]))
        
        response = self.llm.invoke(lc_messages)
        return response.content


class MockProvider(BaseLLMProvider):
    """Mock provider for testing without LLM setup"""
    
    @property
    def model_name(self) -> str:
        return "Mock (Demo Mode)"
    
    def chat(self, messages: List[Dict[str, str]], system_prompt: str) -> str:
        user_message = messages[-1]["content"] if messages else "No message"
        
        return f"""**Analysis Response (Demo Mode)**

Thank you for your question about the driver performance data.

Your question: "{user_message}"

---

**To enable AI analysis, set up one of the following:**

**For Development (Llama 3.1 via Ollama):**
1. Install Ollama: https://ollama.ai/
2. Pull model: `ollama pull llama3.1`
3. Start server: `ollama serve`
4. Set environment: `LLM_PROVIDER=ollama`

**For Production (Mixtral 8x7B via AWS Bedrock):**
1. Configure AWS credentials
2. Enable Mixtral in AWS Bedrock console
3. Set environment: `LLM_PROVIDER=bedrock`

---
*This is a demo response. Configure an LLM provider for real analysis.*"""


class LLMService:
    """
    Main LLM service managing providers

    Environment variables:
    - LLM_PROVIDER: "openai" | "ollama" | "bedrock" | "mock" | "auto"
    - OPENAI_API_KEY: Required for OpenAI provider
    - OPENAI_MODEL: Model name (default: gpt-4o-mini)
    - OLLAMA_MODEL: Model name for Ollama (default: llama3.1)
    - OLLAMA_BASE_URL: Ollama server URL (default: http://localhost:11434)
    - AWS_REGION: AWS region for Bedrock (default: us-east-1)
    """

    _provider: Optional[BaseLLMProvider] = None
    _log = logging.getLogger(__name__)

    @classmethod
    def initialize(cls, provider: Optional[str] = None) -> None:
        """Initialize the LLM provider"""
        provider = provider or os.getenv("LLM_PROVIDER", "auto")
        cls._log.info("Initialising LLM provider", extra={"requested_provider": provider})

        if provider == "auto":
            # Priority: OpenAI → Ollama → Bedrock → Mock
            if OPENAI_AVAILABLE and os.getenv("OPENAI_API_KEY"):
                try:
                    cls._provider = OpenAIProvider(
                        model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
                    )
                    cls._log.info("LLM selected", extra={"provider": cls._provider.model_name})
                    return
                except Exception as e:
                    cls._log.warning("OpenAI init failed, trying next", extra={"error": str(e)})

            if OLLAMA_AVAILABLE:
                try:
                    cls._provider = OllamaProvider(
                        model=os.getenv("OLLAMA_MODEL", "llama3.1"),
                        base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
                    )
                    cls._log.info("LLM selected", extra={"provider": cls._provider.model_name})
                    return
                except Exception as e:
                    cls._log.warning("Ollama init failed, trying next", extra={"error": str(e)})

            if BEDROCK_AVAILABLE and os.getenv("AWS_ACCESS_KEY_ID"):
                try:
                    cls._provider = BedrockMixtralProvider()
                    cls._log.info("LLM selected", extra={"provider": cls._provider.model_name})
                    return
                except Exception as e:
                    cls._log.warning("Bedrock init failed, falling back to mock", extra={"error": str(e)})

            cls._provider = MockProvider()
            cls._log.warning("No real LLM available — using mock provider")

        elif provider == "openai":
            cls._provider = OpenAIProvider(model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"))
            cls._log.info("LLM selected", extra={"provider": cls._provider.model_name})

        elif provider == "ollama":
            cls._provider = OllamaProvider(
                model=os.getenv("OLLAMA_MODEL", "llama3.1"),
                base_url=os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
            )
            cls._log.info("LLM selected", extra={"provider": cls._provider.model_name})

        elif provider == "bedrock":
            cls._provider = BedrockMixtralProvider()
            cls._log.info("LLM selected", extra={"provider": cls._provider.model_name})

        elif provider == "mock":
            cls._provider = MockProvider()
            cls._log.info("LLM selected", extra={"provider": cls._provider.model_name})

        else:
            cls._log.error("Unknown LLM provider requested", extra={"provider": provider})
            raise ValueError(f"Unknown provider: {provider}")
    
    @classmethod
    def get_provider(cls) -> BaseLLMProvider:
        """Get the current provider, initializing if needed"""
        if cls._provider is None:
            cls.initialize()
        return cls._provider
    
    @classmethod
    def chat(cls, messages: List[Dict[str, str]], system_prompt: str) -> str:
        """Send a chat message and get a response"""
        provider = cls.get_provider()
        return provider.chat(messages, system_prompt)
    
    @classmethod
    def get_status(cls) -> Dict:
        """Get provider status information"""
        provider = cls.get_provider()
        return {
            "provider": provider.__class__.__name__,
            "model_name": provider.model_name,
            "configured": not isinstance(provider, MockProvider),
        }
