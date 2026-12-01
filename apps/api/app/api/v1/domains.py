"""Domain registry endpoint."""

from fastapi import APIRouter

from app.domains.registry import get_domain_registry
from app.schemas.trends import DomainInfoOut, DomainsResponse, FilterSpecOut

router = APIRouter(tags=["domains"])


@router.get("/domains", response_model=DomainsResponse, summary="List supported domains")
async def list_domains() -> DomainsResponse:
    """Return all registered visual trend domains and their metadata filters."""
    registry = get_domain_registry()
    domains = [
        DomainInfoOut(
            domain_id=adapter.domain_id,
            display_name=adapter.display_name,
            filters=[
                FilterSpecOut(key=f.key, label=f.label, value_type=f.value_type)
                for f in adapter.supported_filters()
            ],
        )
        for adapter in registry.all_adapters()
    ]
    return DomainsResponse(domains=domains)
