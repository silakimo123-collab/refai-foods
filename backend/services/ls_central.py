import httpx
import logging
from typing import Optional
from config import (
    LS_CENTRAL_BASE_URL,
    LS_CENTRAL_COMPANY,
    LS_CENTRAL_TOKEN,
)

logger = logging.getLogger(__name__)


class LSCentralClient:
    def __init__(self):
        self.base_url = f"{LS_CENTRAL_BASE_URL}/companies('{LS_CENTRAL_COMPANY}')"
        self.headers = {
            "Authorization": f"Bearer {LS_CENTRAL_TOKEN}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    async def _get(self, endpoint: str, params: Optional[dict] = None) -> dict:
        url = f"{self.base_url}/{endpoint}"
        async with httpx.AsyncClient(timeout=30.0) as client:
            try:
                resp = await client.get(url, headers=self.headers, params=params)
                resp.raise_for_status()
                return resp.json()
            except httpx.HTTPStatusError as e:
                logger.error(f"LS Central HTTP error {e.response.status_code}: {e}")
                return {"error": str(e)}
            except Exception as e:
                logger.error(f"LS Central connection error: {e}")
                return {"error": str(e)}

    async def get_items(self, top: int = 100, skip: int = 0) -> list:
        params = {
            "$top": top,
            "$skip": skip,
            "$filter": "blocked eq false",
            "$select": "no,description,baseUnitOfMeasure,unitPrice,blocked",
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


ls_central = LSCentralClient()
