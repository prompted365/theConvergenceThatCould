"""
Sunlink GPUaaS Client

Python client for calling Sunlink GPUaaS Adapter API
Use this from Python Lambda functions, Flask/FastAPI backends, or scripts
"""

import os
import requests
from typing import Dict, Optional, List
from dataclasses import dataclass


@dataclass
class EnhanceImageResponse:
    assessment_id: str
    image_type: str
    original_url: str
    enhanced_url: str
    scale_factor: int
    processing_time_ms: int
    cost_usd: float
    gpu_seconds: float
    job_id: str


@dataclass
class EnhanceAssessmentResponse:
    total_cost_usd: float
    total_gpu_seconds: float
    rgb: Optional[EnhanceImageResponse] = None
    flux: Optional[EnhanceImageResponse] = None
    dsm: Optional[EnhanceImageResponse] = None


@dataclass
class JobStatus:
    job_id: str
    status: str
    progress: Optional[int] = None
    cost_usd_so_far: Optional[float] = None


@dataclass
class AssessmentCosts:
    assessment_id: str
    total_cost_usd: float
    jobs: int


@dataclass
class MonthlyUsage:
    period: str
    total_cost_usd: float
    total_gpu_hours: float
    assessments_processed: int
    images_enhanced: int


class SunlinkGpuClient:
    """
    Client for Sunlink GPUaaS Adapter API

    Usage:
        client = SunlinkGpuClient(base_url="http://localhost:3001")

        # Enhance single image
        result = client.enhance_image(
            assessment_id="solar-xyz789",
            image_url="s3://sunlink-solar/rgb.png",
            image_type="rgb",
            scale_factor=4
        )

        print(f"Enhanced URL: {result.enhanced_url}")
        print(f"Cost: ${result.cost_usd}")
    """

    def __init__(self, base_url: str = None, timeout: int = 120):
        """
        Initialize client

        Args:
            base_url: API base URL (defaults to SUNLINK_GPU_API_URL env var or localhost:3001)
            timeout: Request timeout in seconds (default: 120)
        """
        self.base_url = base_url or os.getenv("SUNLINK_GPU_API_URL", "http://localhost:3001")
        self.timeout = timeout
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})

    def enhance_image(
        self,
        assessment_id: str,
        image_url: str,
        image_type: str,
        scale_factor: int = 4,
        model: str = None
    ) -> EnhanceImageResponse:
        """
        Enhance single solar image

        Args:
            assessment_id: Assessment ID
            image_url: S3 URL of image
            image_type: "rgb", "flux", or "dsm"
            scale_factor: Upscaling factor (default: 4)
            model: Optional model override

        Returns:
            EnhanceImageResponse with enhanced URL and cost
        """
        payload = {
            "assessmentId": assessment_id,
            "imageUrl": image_url,
            "imageType": image_type,
            "scaleFactor": scale_factor,
        }

        if model:
            payload["model"] = model

        response = self._request("POST", "/enhance/image", json=payload)
        data = response["data"]

        return EnhanceImageResponse(
            assessment_id=data["assessmentId"],
            image_type=data["imageType"],
            original_url=data["originalUrl"],
            enhanced_url=data["enhancedUrl"],
            scale_factor=data["scaleFactor"],
            processing_time_ms=data["processingTimeMs"],
            cost_usd=data["costUsd"],
            gpu_seconds=data["gpuSeconds"],
            job_id=data["jobId"],
        )

    def enhance_assessment(
        self,
        assessment_id: str,
        images: Dict[str, str],
        scale_factor: int = 4
    ) -> EnhanceAssessmentResponse:
        """
        Enhance all images for assessment (batch)

        Args:
            assessment_id: Assessment ID
            images: Dict with keys: rgbUrl, fluxUrl, dsmUrl
            scale_factor: Upscaling factor (default: 4)

        Returns:
            EnhanceAssessmentResponse with all enhanced images and total cost
        """
        payload = {
            "assessmentId": assessment_id,
            "images": images,
            "scaleFactor": scale_factor,
        }

        response = self._request("POST", "/enhance/assessment", json=payload)
        data = response["data"]

        def to_image_response(img_data):
            if not img_data:
                return None
            return EnhanceImageResponse(
                assessment_id=img_data["assessmentId"],
                image_type=img_data["imageType"],
                original_url=img_data["originalUrl"],
                enhanced_url=img_data["enhancedUrl"],
                scale_factor=img_data["scaleFactor"],
                processing_time_ms=img_data["processingTimeMs"],
                cost_usd=img_data["costUsd"],
                gpu_seconds=img_data["gpuSeconds"],
                job_id=img_data["jobId"],
            )

        return EnhanceAssessmentResponse(
            rgb=to_image_response(data.get("rgb")),
            flux=to_image_response(data.get("flux")),
            dsm=to_image_response(data.get("dsm")),
            total_cost_usd=data["totalCostUsd"],
            total_gpu_seconds=data["totalGpuSeconds"],
        )

    def get_job_status(self, job_id: str) -> JobStatus:
        """Get job status"""
        response = self._request("GET", f"/jobs/{job_id}")
        data = response["data"]

        return JobStatus(
            job_id=data["job_id"],
            status=data["status"],
            progress=data.get("progress"),
            cost_usd_so_far=data.get("cost_usd_so_far"),
        )

    def get_assessment_costs(
        self,
        assessment_id: str,
        start_date: str = None,
        end_date: str = None
    ) -> AssessmentCosts:
        """Get GPU costs for assessment"""
        params = {}
        if start_date:
            params["startDate"] = start_date
        if end_date:
            params["endDate"] = end_date

        response = self._request(
            "GET",
            f"/assessments/{assessment_id}/costs",
            params=params
        )
        data = response["data"]

        return AssessmentCosts(
            assessment_id=data["assessmentId"],
            total_cost_usd=data["totalCostUsd"],
            jobs=data["jobs"],
        )

    def get_monthly_usage(self, year: int, month: int) -> MonthlyUsage:
        """Get monthly usage summary"""
        response = self._request(
            "GET",
            "/usage/monthly",
            params={"year": year, "month": month}
        )
        data = response["data"]

        return MonthlyUsage(
            period=data["period"],
            total_cost_usd=data["totalCostUsd"],
            total_gpu_hours=data["totalGpuHours"],
            assessments_processed=data["assessmentsProcessed"],
            images_enhanced=data["imagesEnhanced"],
        )

    def get_provider_info(self) -> Dict:
        """Get current GPU provider info"""
        response = self._request("GET", "/provider")
        return response["data"]

    def health_check(self) -> Dict:
        """Health check"""
        return self._request("GET", "/health")

    def _request(
        self,
        method: str,
        path: str,
        json: Dict = None,
        params: Dict = None
    ) -> Dict:
        """
        Make HTTP request to API

        Args:
            method: HTTP method
            path: API path
            json: JSON body (for POST)
            params: Query parameters

        Returns:
            Response JSON

        Raises:
            requests.exceptions.RequestException: On API error
        """
        url = f"{self.base_url}{path}"

        try:
            response = self.session.request(
                method=method,
                url=url,
                json=json,
                params=params,
                timeout=self.timeout
            )

            response.raise_for_status()

            return response.json()
        except requests.exceptions.Timeout:
            raise RuntimeError(f"Sunlink GPU API request timeout ({self.timeout}s)")
        except requests.exceptions.RequestException as e:
            raise RuntimeError(f"Sunlink GPU API error: {e}")


# Singleton instance
_client_instance: Optional[SunlinkGpuClient] = None


def get_sunlink_gpu_client(base_url: str = None, timeout: int = 120) -> SunlinkGpuClient:
    """
    Get singleton Sunlink GPU client

    Args:
        base_url: API base URL (optional)
        timeout: Request timeout in seconds (optional)

    Returns:
        SunlinkGpuClient instance
    """
    global _client_instance

    if _client_instance is None:
        _client_instance = SunlinkGpuClient(base_url=base_url, timeout=timeout)

    return _client_instance
