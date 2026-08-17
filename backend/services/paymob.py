import httpx
import hashlib
import hmac
import logging
from typing import Optional
from config import PAYMOB_API_KEY, PAYMOB_INTEGRATION_ID, PAYMOB_IFRAME_ID, PAYMOB_HMAC_SECRET

logger = logging.getLogger(__name__)

PAYMOB_AUTH_URL = "https://accept.paymob.com/api/auth/tokens"
PAYMOB_ORDER_URL = "https://accept.paymob.com/api/ecommerce/orders"
PAYMOB_PAYMENT_KEY_URL = "https://accept.paymob.com/api/acceptance/payment_keys"
PAYMOB_IFRAME_URL = "https://accept.paymob.com/api/acceptance/iframes"

PAYMENT_METHODS = {
    "card": 1,
    "wallet": 2,
    "installments": 3,
    "fawry": 50,
    "vodafone_cash": 74,
}


class PaymobService:
    def __init__(self):
        self.api_key = PAYMOB_API_KEY
        self.integration_id = PAYMOB_INTEGRATION_ID
        self.iframe_id = PAYMOB_IFRAME_ID
        self.hmac_secret = PAYMOB_HMAC_SECRET

    async def _get_auth_token(self) -> str:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(PAYMOB_AUTH_URL, json={"api_key": self.api_key})
            resp.raise_for_status()
            return resp.json()["token"]

    async def create_order(
        self,
        amount: float,
        items: list,
        shipping_data: Optional[dict] = None,
    ) -> dict:
        token = await self._get_auth_token()
        order_items = []
        for item in items:
            order_items.append({
                "name": item.get("name", "Product"),
                "description": item.get("description", ""),
                "amount_cents": int(item.get("amount", 0) * 100),
                "quantity": int(item.get("quantity", 1)),
            })

        order_data = {
            "auth_token": token,
            "delivery_needed": True,
            "amount_cents": int(amount * 100),
            "currency": "EGP",
            "items": order_items,
        }

        if shipping_data:
            order_data["shipping_data"] = shipping_data

        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(PAYMOB_ORDER_URL, json=order_data)
            resp.raise_for_status()
            return resp.json()

    async def get_payment_key(
        self,
        order_id: int,
        amount: float,
        billing_data: dict,
        payment_method: str = "card",
    ) -> str:
        token = await self._get_auth_token()

        method_id = PAYMENT_METHODS.get(payment_method, 1)

        payment_data = {
            "auth_token": token,
            "amount_cents": int(amount * 100),
            "expiration": 3600,
            "order_id": order_id,
            "billing_data": billing_data,
            "currency": "EGP",
            "integration_id": method_id if isinstance(method_id, int) else self.integration_id,
        }

        if payment_method == "card":
            payment_data["integration_id"] = self.integration_id

        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(PAYMOB_PAYMENT_KEY_URL, json=payment_data)
            resp.raise_for_status()
            return resp.json()["token"]

    def get_iframe_url(self, payment_token: str) -> str:
        return f"https://accept.paymob.com/api/acceptance/iframes/{self.iframe_id}?payment_token={payment_token}"

    def verify_callback(self, data: dict) -> bool:
        received_hmac = data.get("hmac", "")
        fields = [
            "amount_cents",
            "created_at",
            "currency",
            "error_occured",
            "has_parent_transaction",
            "id",
            "integration_id",
            "is_3d_secure",
            "is_auth",
            "is_capture",
            "is_refunded",
            "is_standalone_payment",
            "owner",
            "pending",
            "source_data_pan",
            "source_data_sub_type",
            "source_data_type",
            "success",
        ]
        sorted_fields = sorted(
            [(k, str(data.get(k, ""))) for k in fields if k in data],
            key=lambda x: x[0],
        )
        concatenated = "".join([v for _, v in sorted_fields])
        computed_hmac = hmac.new(
            self.hmac_secret.encode("utf-8"),
            concatenated.encode("utf-8"),
            hashlib.sha512,
        ).hexdigest()
        return hmac.compare_digest(received_hmac, computed_hmac)


paymob = PaymobService()
