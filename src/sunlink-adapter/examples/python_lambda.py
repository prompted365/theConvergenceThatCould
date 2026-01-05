"""
Sunlink Solar Assessment Lambda - Python Integration Example

Drop this into your existing AWS Lambda function
Works with Python 3.9+ Lambda runtime
"""

import json
import os
import boto3
from datetime import datetime

# Add to Lambda layer or deployment package
import sys
sys.path.append('/opt/python')  # Lambda layer path

from sunlink_adapter.client import get_sunlink_gpu_client


# AWS clients
s3 = boto3.client('s3')
dynamodb = boto3.resource('dynamodb')
assessments_table = dynamodb.Table(os.getenv('ASSESSMENTS_TABLE', 'sunlink-assessments'))


def lambda_handler(event, context):
    """
    Solar assessment webhook Lambda handler

    Triggered by: API Gateway, EventBridge, SNS, etc.

    Event payload:
    {
        "contactId": "ghl-contact-123",
        "address": "123 Main St, San Francisco, CA"
    }
    """
    try:
        body = json.loads(event.get('body', '{}'))
        contact_id = body.get('contactId')
        address = body.get('address')

        print(f"Processing solar assessment for {address}")

        # ========== EXISTING SUNLINK LOGIC ==========

        # 1. Geocode address
        geocoded = geocode_address(address)
        if not geocoded['lat'] or not geocoded['lng']:
            return {
                'statusCode': 400,
                'body': json.dumps({'error': 'Geocoding failed'})
            }

        # 2. Call Google Solar API
        solar_data = call_google_solar_api(geocoded['lat'], geocoded['lng'])

        # 3. Extract low-quality imagery
        building_insights = solar_data.get('buildingInsights', {})
        rgb_url = solar_data.get('imagery', {}).get('rgbUrl')
        flux_url = building_insights.get('solarPotential', {}).get('annualFluxUrl')
        dsm_url = solar_data.get('imagery', {}).get('dsmUrl')

        # Create assessment record
        assessment_id = f"solar-{int(datetime.now().timestamp() * 1000)}"
        create_assessment({
            'id': assessment_id,
            'contact_id': contact_id,
            'address': address,
            'lat': geocoded['lat'],
            'lng': geocoded['lng'],
            'rgb_url': rgb_url,
            'flux_url': flux_url,
            'dsm_url': dsm_url,
            'status': 'processing',
        })

        # ========== NEW: GPU ENHANCEMENT ==========

        # Initialize GPU client
        gpu_client = get_sunlink_gpu_client(
            base_url=os.getenv('SUNLINK_GPU_API_URL', 'http://localhost:3001')
        )

        print(f"Enhancing images for assessment {assessment_id}...")

        # Enhance all images (batch)
        enhanced = gpu_client.enhance_assessment(
            assessment_id=assessment_id,
            images={
                'rgbUrl': rgb_url,
                'fluxUrl': flux_url,
                'dsmUrl': dsm_url,
            },
            scale_factor=4  # 4x upscale
        )

        print(f"✓ Images enhanced:")
        print(f"  RGB: {enhanced.rgb.enhanced_url if enhanced.rgb else 'N/A'}")
        print(f"  Flux: {enhanced.flux.enhanced_url if enhanced.flux else 'N/A'}")
        print(f"  DSM: {enhanced.dsm.enhanced_url if enhanced.dsm else 'N/A'}")
        print(f"  Cost: ${enhanced.total_cost_usd:.4f}")
        print(f"  GPU time: {enhanced.total_gpu_seconds}s")

        # Update assessment with enhanced URLs
        update_assessment(assessment_id, {
            'rgb_url_4k': enhanced.rgb.enhanced_url if enhanced.rgb else None,
            'flux_url_4k': enhanced.flux.enhanced_url if enhanced.flux else None,
            'dsm_url_4k': enhanced.dsm.enhanced_url if enhanced.dsm else None,
            'gpu_cost_usd': enhanced.total_cost_usd,
            'gpu_seconds': enhanced.total_gpu_seconds,
            'status': 'enhanced',
        })

        # ========== EXISTING SUNLINK LOGIC (CONTINUED) ==========

        # Generate report with enhanced images
        report_url = generate_solar_report(
            assessment_id=assessment_id,
            building_insights=building_insights,
            enhanced_images={
                'rgb': enhanced.rgb.enhanced_url if enhanced.rgb else rgb_url,
                'flux': enhanced.flux.enhanced_url if enhanced.flux else flux_url,
                'dsm': enhanced.dsm.enhanced_url if enhanced.dsm else dsm_url,
            }
        )

        # Update GHL custom field with report URL
        update_ghl_contact(contact_id, {
            'solar_report_url': report_url,
            'solar_assessment_id': assessment_id,
            'gpu_cost': enhanced.total_cost_usd,
        })

        # Send to customer
        send_report_email(contact_id, report_url)

        return {
            'statusCode': 200,
            'body': json.dumps({
                'success': True,
                'assessmentId': assessment_id,
                'reportUrl': report_url,
                'gpuCost': enhanced.total_cost_usd,
            })
        }

    except Exception as e:
        print(f"Solar assessment error: {str(e)}")
        return {
            'statusCode': 500,
            'body': json.dumps({'error': str(e)})
        }


# ========== HELPER FUNCTIONS (EXISTING SUNLINK CODE) ==========

def geocode_address(address: str) -> dict:
    """Your existing geocoding logic"""
    # Placeholder
    return {'lat': 37.7749, 'lng': -122.4194}


def call_google_solar_api(lat: float, lng: float) -> dict:
    """Your existing Google Solar API call"""
    # Placeholder
    return {}


def create_assessment(data: dict):
    """Your existing database insert"""
    assessments_table.put_item(Item=data)


def update_assessment(assessment_id: str, data: dict):
    """Your existing database update"""
    assessments_table.update_item(
        Key={'id': assessment_id},
        UpdateExpression='SET ' + ', '.join(f'{k} = :{k}' for k in data.keys()),
        ExpressionAttributeValues={f':{k}': v for k, v in data.items()}
    )


def generate_solar_report(assessment_id: str, building_insights: dict, enhanced_images: dict) -> str:
    """Your existing report generation"""
    # Placeholder
    return f"https://sunlink-reports.s3.amazonaws.com/{assessment_id}.pdf"


def update_ghl_contact(contact_id: str, data: dict):
    """Your existing GHL API call"""
    pass


def send_report_email(contact_id: str, report_url: str):
    """Your existing email sending"""
    pass


# ========== ALTERNATIVE: SINGLE IMAGE ENHANCEMENT ==========

def enhance_single_image(assessment_id: str, image_url: str, image_type: str):
    """Enhance single image"""
    gpu_client = get_sunlink_gpu_client()

    enhanced = gpu_client.enhance_image(
        assessment_id=assessment_id,
        image_url=image_url,
        image_type=image_type,
        scale_factor=4
    )

    print(f"Enhanced {image_type}: {enhanced.enhanced_url}")
    print(f"Cost: ${enhanced.cost_usd:.6f}")

    return enhanced


# ========== COST TRACKING ==========

def track_monthly_gpu_costs():
    """Track monthly GPU usage"""
    gpu_client = get_sunlink_gpu_client()

    now = datetime.now()
    usage = gpu_client.get_monthly_usage(now.year, now.month)

    print(f"GPU Usage for {usage.period}:")
    print(f"  Assessments: {usage.assessments_processed}")
    print(f"  Images: {usage.images_enhanced}")
    print(f"  GPU Hours: {usage.total_gpu_hours:.2f}")
    print(f"  Total Cost: ${usage.total_cost_usd:.2f}")

    # Store in your billing database
    store_billing_record({
        'period': usage.period,
        'provider': 'prompted_gpuaas',
        'cost_usd': usage.total_cost_usd,
        'gpu_hours': usage.total_gpu_hours,
        'assessments': usage.assessments_processed,
    })


def store_billing_record(data: dict):
    """Your existing billing storage"""
    billing_table = dynamodb.Table(os.getenv('BILLING_TABLE', 'sunlink-billing'))
    billing_table.put_item(Item=data)


# ========== SCHEDULED COST REPORTING (EventBridge) ==========

def monthly_cost_report_handler(event, context):
    """
    Scheduled Lambda (EventBridge cron)
    Trigger: cron(0 0 1 * ? *)  # 1st of month at midnight
    """
    try:
        track_monthly_gpu_costs()

        return {
            'statusCode': 200,
            'body': json.dumps({'success': True})
        }
    except Exception as e:
        print(f"Cost reporting error: {str(e)}")
        return {
            'statusCode': 500,
            'body': json.dumps({'error': str(e)})
        }
