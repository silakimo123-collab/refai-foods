import httpx
import logging
from datetime import datetime, timedelta
from typing import Optional
from config import (
    BC_BASE_URL,
    BC_TENANT_ID,
    BC_CLIENT_ID,
    BC_CLIENT_SECRET,
    BC_COMPANY_ID,
    BC_ENVIRONMENT,
)

logger = logging.getLogger(__name__)


class BusinessCentralClient:
    def __init__(self):
        self.base_url = (
            f"{BC_BASE_URL}/{BC_TENANT_ID}/{BC_ENVIRONMENT}/api/v2.0"
            f"/companies({BC_COMPANY_ID})"
        )
        self._token: Optional[str] = None
        self._token_expires: datetime = datetime.min

    async def _get_token(self) -> str:
        if self._token and datetime.utcnow() < self._token_expires:
            return self._token

        token_url = f"https://login.microsoftonline.com/{BC_TENANT_ID}/oauth2/v2.0/token"
        data = {
            "grant_type": "client_credentials",
            "client_id": BC_CLIENT_ID,
            "client_secret": BC_CLIENT_SECRET,
            "scope": "https://api.businesscentral.dynamics.com/.default",
        }
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(token_url, data=data)
            resp.raise_for_status()
            token_data = resp.json()
            self._token = token_data["access_token"]
            self._token_expires = datetime.utcnow() + timedelta(seconds=token_data.get("expires_in", 3600) - 60)
            return self._token

    async def _get_headers(self) -> dict:
        token = await self._get_token()
        return {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    async def _get(self, endpoint: str, params: Optional[dict] = None) -> dict:
        url = f"{self.base_url}/{endpoint}"
        headers = await self._get_headers()
        async with httpx.AsyncClient(timeout=30.0) as client:
            try:
                resp = await client.get(url, headers=headers, params=params)
                resp.raise_for_status()
                return resp.json()
            except httpx.HTTPStatusError as e:
                logger.error(f"BC HTTP error {e.response.status_code}: {e}")
                return {"error": str(e)}
            except Exception as e:
                logger.error(f"BC connection error: {e}")
                return {"error": str(e)}

    async def get_items(self, top: int = 100, skip: int = 0) -> list:
        params = {
            "$top": top,
            "$skip": skip,
            "$filter": "blocked eq false",
            "$select": "number,displayName,baseUnitOfMeasure,type",
        }
        data = await self._get("items", params)
        return data.get("value", [])

    async def get_all_items(self) -> list:
        all_items = []
        skip = 0
        top = 100
        while True:
            batch = await self.get_items(top=top, skip=skip)
            if not batch:
                break
            all_items.extend(batch)
            if len(batch) < top:
                break
            skip += top
        return all_items

    async def get_item_inventory(self, item_no: str) -> list:
        params = {
            "$filter": f"itemId eq '{item_no}'",
            "$select": "locationCode,quantityOnHand,quantityReserved,quantityAvailable",
        }
        data = await self._get("inventoryLevels", params)
        return data.get("value", [])

    async def get_locations(self) -> list:
        params = {
            "$select": "code,name",
            "$filter": "blocked eq false",
        }
        data = await self._get("locations", params)
        return data.get("value", [])

    async def get_all_inventory(self) -> list:
        params = {
            "$select": "itemNo,locationCode,quantityOnHand,quantityReserved,quantityAvailable",
        }
        data = await self._get("inventoryLevels", params)
        return data.get("value", [])


business_central = BusinessCentralClient()
