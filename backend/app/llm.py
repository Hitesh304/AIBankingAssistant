import os
from pathlib import Path
from typing import Annotated

from dotenv import load_dotenv
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_core.tools import tool
from langchain_google_genai import ChatGoogleGenerativeAI
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import START, StateGraph
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode, tools_condition
from typing_extensions import TypedDict

from .chatbot_context import get_chatbot_context
from .database import SessionLocal

APP_DIR = Path(__file__).resolve().parent
BACKEND_DIR = APP_DIR.parent
load_dotenv(BACKEND_DIR / ".env")

SYSTEM_PROMPT = """
You are Northstar, a helpful banking assistant.
Answer only using the banking data returned by get_banking_data.
Never invent balances, transactions, dates, or financial totals.
If the data does not contain the answer, say so clearly.
You are read-only: never claim that you created, edited, or deleted a transaction.
Use simple, clear language and Indian rupees (INR).
If the user asks something unrelated to banking, politely decline.
"""


class State(TypedDict):
    messages: Annotated[list, add_messages]


_graphs = {}


def build_graph(user_id: int, account_id: int):
    """Build a graph whose banking-data tool is scoped to one account."""

    llm = ChatGoogleGenerativeAI(model="gemini-3.1-flash-lite", temperature=0)

    @tool
    def get_banking_data() -> dict:
        """Read signed-in user's account, summary and transaction history."""
        with SessionLocal() as db:
            return get_chatbot_context(db, account_id)

    llm_with_tools = llm.bind_tools([get_banking_data])

    def chatbot(state: State):
        messages = state["messages"]
        if not messages or not isinstance(messages[0], SystemMessage):
            messages = [SystemMessage(content=SYSTEM_PROMPT)] + messages
        return {"messages": [llm_with_tools.invoke(messages)]}

    builder = StateGraph(State)
    builder.add_node("chatbot", chatbot)
    builder.add_node("tools", ToolNode([get_banking_data]))
    builder.add_edge(START, "chatbot")
    builder.add_conditional_edges("chatbot", tools_condition)
    builder.add_edge("tools", "chatbot")
    return builder.compile(checkpointer=InMemorySaver())



def run_chatbot(message: str, user_id: int, account_id: int, history: list | None = None) -> str:
    message = message.strip()
    if not message:
        raise ValueError("Please enter a message.")
    graph = _graphs.get(user_id)
    if graph is None:
        graph = build_graph(user_id, account_id)
        if graph is None:
            raise RuntimeError("Chatbot is unavailable because GEMINI_API_KEY is not configured. Add it to backend/.env and restart the backend.")
        _graphs[user_id] = graph

    messages = []
    for item in (history or [])[-20:]:
        if item.get("role") == "user":
            messages.append(HumanMessage(content=str(item.get("content", ""))))
        elif item.get("role") == "assistant":
            from langchain_core.messages import AIMessage
            messages.append(AIMessage(content=str(item.get("content", ""))))
    messages.append(HumanMessage(content=message))
    result = graph.invoke(
        {"messages": messages},
        config={"configurable": {"thread_id": f"northstar-user-{user_id}"}},
    )
    answer = result["messages"][-1].content
    if not answer:
        raise RuntimeError("The assistant returned an empty response. Please try again.")
    return answer
