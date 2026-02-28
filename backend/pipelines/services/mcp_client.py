"""Shared helpers for creating Galaxy MCP client connections."""

from django.conf import settings
from fastmcp import Client
from fastmcp.client.transports.stdio import UvxStdioTransport


def create_mcp_transport() -> UvxStdioTransport:
    return UvxStdioTransport(
        tool_name="galaxy-mcp",
        env_vars={
            "GALAXY_URL": settings.GALAXY_URL,
            "GALAXY_API_KEY": settings.GALAXY_API_KEY,
        },
    )


def create_mcp_client() -> Client:
    return Client(create_mcp_transport())
