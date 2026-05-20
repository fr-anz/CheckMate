from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import Optional, List
from pydantic import BaseModel, validator
from src.models.models import FactCheck, User
from src.services.ai_service import AIService
from src.api.deps import get_db, get_current_user, get_ai_service
from datetime import datetime, timedelta
from collections import defaultdict
from src.core.config import settings
import hashlib

router = APIRouter()

# Simple in-memory rate limiter for prototype
user_requests = defaultdict(list)

def generate_content_hash(content: str, content_type: str, image_urls: List[str] = None) -> str:
    """Generate a unique hash for content to check for duplicates in database"""
    hash_input = f"{content_type}:{content}"
    if image_urls:
        hash_input += f":{','.join(sorted(image_urls))}"
    return hashlib.sha256(hash_input.encode()).hexdigest()

def get_cached_fact_check(db: Session, content_hash: str) -> Optional[FactCheck]:
    """Check if a similar fact-check exists in the database (within last 24 hours)"""
    twenty_four_hours_ago = datetime.now() - timedelta(hours=settings.CACHE_TTL_HOURS)
    
    fact_check = db.query(FactCheck).filter(
        FactCheck.content_hash == content_hash,
        FactCheck.created_at >= twenty_four_hours_ago,
        FactCheck.status == "completed"
    ).order_by(FactCheck.created_at.desc()).first()
    
    return fact_check

def check_rate_limit(user_id: int) -> bool:
    """Check if user has exceeded rate limit"""
    now = datetime.now()
    rate_window = timedelta(minutes=1)
    
    # Remove old requests outside the time window
    user_requests[user_id] = [
        req_time for req_time in user_requests[user_id]
        if now - req_time < rate_window
    ]
    
    # Check if limit exceeded
    if len(user_requests[user_id]) >= settings.RATE_LIMIT_PER_MINUTE:
        return False
    
    # Add current request
    user_requests[user_id].append(now)
    return True

class FactCheckRequest(BaseModel):
    content: str  # Can be text, single image URL, or caption for images
    content_type: str  # "text", "image", "url", "post"
    language: Optional[str] = None
    url: Optional[str] = None
    image_urls: Optional[List[str]] = None  # For multiple images (like FB post with multiple images)
    
    @validator('content')
    def validate_content_length(cls, v, values):
        """Validate content length to prevent excessive API costs"""
        content_type = values.get('content_type', '')
        if content_type in ['text', 'url', 'post'] and len(v) > settings.MAX_CONTENT_LENGTH:
            raise ValueError(f'Content must be {settings.MAX_CONTENT_LENGTH} characters or less')
        return v
    
    @validator('image_urls')
    def validate_image_count(cls, v):
        """Validate number of images to prevent excessive processing"""
        if v and len(v) > settings.MAX_IMAGES_PER_REQUEST:
            raise ValueError(f'Maximum {settings.MAX_IMAGES_PER_REQUEST} images allowed per request')
        return v
    
    @validator('content_type')
    def validate_content_type(cls, v):
        """Validate content type"""
        allowed_types = ['text', 'image', 'url', 'post']
        if v not in allowed_types:
            raise ValueError(f'Content type must be one of: {", ".join(allowed_types)}')
        return v

@router.post("/verify")
async def verify_content(
    request: FactCheckRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    ai_service: AIService = Depends(get_ai_service)
):
    try:
        # LOG INCOMING REQUEST
        import logging
        logger = logging.getLogger(__name__)
        logger.info(f"📥 Received fact-check request from user {current_user.email}")
        logger.info(f"   Content: {request.content[:100]}..." if len(request.content) > 100 else f"   Content: {request.content}")
        logger.info(f"   Content Type: {request.content_type}")
        logger.info(f"   Language: {request.language}")
        logger.info(f"   Image URLs: {request.image_urls}")
        
        # Check rate limit
        if not check_rate_limit(current_user.id):
            raise HTTPException(
                status_code=429,
                detail={
                    "message": "Rate limit exceeded",
                    "limit": settings.RATE_LIMIT_PER_MINUTE,
                    "window": "1 minute",
                    "retry_after": "60 seconds"
                }
            )
        
        # Generate content hash for database lookup
        content_hash = generate_content_hash(
            request.content,
            request.content_type,
            request.image_urls
        )
        
        # First check database for existing fact-check (database cache layer)
        existing_fact_check = get_cached_fact_check(db, content_hash)
        if existing_fact_check and settings.ENABLE_CACHE:
            # Found in database - return existing result
            result = existing_fact_check.ai_analysis
            result["from_cache"] = True
            result["from_database"] = True
            result["cached_at"] = existing_fact_check.created_at.isoformat()
            
            analysis_data = result.get("analysis", {})
            
            return {
                "fact_check_id": existing_fact_check.id,
                "content": request.content,
                "content_type": request.content_type,
                "language": existing_fact_check.language,
                "credibility_score": existing_fact_check.credibility_score,
                "from_cache": True,
                "from_database": True,
                "cached_at": existing_fact_check.created_at.isoformat(),
                "analysis": {
                    "summary_en": analysis_data.get("summary_en", ""),
                    "summary_fil": analysis_data.get("summary_fil", ""),
                    "key_findings": analysis_data.get("key_findings", []),
                    "verification_status": analysis_data.get("verification_status", "UNVERIFIED")
                },
                "sources": result.get("sources", []),
                "confidence_explanation": result.get("confidence_explanation", ""),
                "created_at": existing_fact_check.created_at.isoformat()
            }
        
        # Not in database, proceed with AI verification
        # Determine how to analyze based on content_type and what's provided
        if request.content_type == "post":
            # FB Post with caption and/or images
            result = await ai_service.verify_combined_content(
                text=request.content if request.content else None,
                image_urls=request.image_urls if request.image_urls else None,
                language=request.language
            )
        elif request.content_type == "text":
            # Just text/claim verification
            result = await ai_service.verify_text_content(
                request.content,
                request.language
            )
        elif request.content_type == "image":
            # Single image verification
            image_url = request.content  # The content field contains the image URL
            result = await ai_service.verify_image_content(image_url)
        elif request.content_type == "url":
            # URL to a website claim
            result = await ai_service.verify_text_content(
                request.content,  # The URL will be extracted and analyzed
                request.language
            )
        else:
            raise HTTPException(
                status_code=400,
                detail="Unsupported content type. Use: 'text', 'image', 'url', or 'post'"
            )
            
        if "error" in result:
            if "Not a verifiable claim" in result.get("error", ""):
                raise HTTPException(
                    status_code=400,
                    detail={
                        "message": "Not a verifiable claim",
                        "type": result.get("details", {}).get("type", "UNKNOWN"),
                        "explanation": result.get("details", {}).get("explanation", ""),
                        "recommendation": result.get("details", {}).get("recommendation", "")
                    }
                )
            else:
                raise HTTPException(
                    status_code=500,
                    detail=f"AI Service error: {result.get('error', 'Unknown error')}"
                )

        # Prepare content and source URLs for database
        content_text = request.content
        source_urls_list = []
        
        # Extract sources from result
        if result.get("sources"):
            for source in result["sources"]:
                if isinstance(source, dict) and source.get("url"):
                    source_urls_list.append(source["url"])
                elif isinstance(source, dict) and source.get("link"):
                    source_urls_list.append(source["link"])
        
        # For combined content, also include image URLs
        if request.content_type == "post" and request.image_urls:
            content_text = f"Caption: {request.content}\nImages: {', '.join(request.image_urls)}"
        
        # Create fact check record with content hash for database caching
        fact_check = FactCheck(
            user_id=current_user.id,
            content_text=content_text,
            content_url=request.url,
            content_hash=content_hash,  # Store content hash for duplicate detection
            language=result.get("language", request.language),
            credibility_score=float(result.get("credibility_score", 50.0)),
            ai_analysis=result,
            status="completed",
            source_urls=source_urls_list
        )
        
        db.add(fact_check)
        db.commit()
        db.refresh(fact_check)
        
        # Format response with complete analysis
        analysis_data = result.get("analysis", {})
        
        response = {
            "fact_check_id": fact_check.id,
            "content": request.content,
            "content_type": request.content_type,
            "language": fact_check.language,
            "credibility_score": fact_check.credibility_score,
            "from_cache": result.get("from_cache", False),
            "from_database": False,  # This is a fresh AI analysis, not from database
            "analysis": {
                "summary_en": analysis_data.get("summary_en", ""),
                "summary_fil": analysis_data.get("summary_fil", ""),
                "key_findings": analysis_data.get("key_findings", []),
                "verification_status": analysis_data.get("verification_status", "UNVERIFIED")
            },
            "sources": result.get("sources", []),
            "confidence_explanation": result.get("confidence_explanation", ""),
            "created_at": fact_check.created_at.isoformat() if fact_check.created_at else None
        }
        
        # Add detailed breakdown for combined content
        if request.content_type == "post" and "detailed_breakdown" in result:
            response["detailed_breakdown"] = result["detailed_breakdown"]
            response["overall_verdict"] = result.get("overall_verdict", "UNVERIFIED")
        
        return response
    
    except HTTPException:
        # Re-raise HTTP exceptions (rate limit, bad request, etc.)
        raise
    except Exception as e:
        # Log unexpected errors with full details
        import logging
        import traceback
        logger = logging.getLogger(__name__)
        logger.error(f"❌ UNEXPECTED ERROR in fact-check endpoint:")
        logger.error(f"   User: {current_user.email}")
        logger.error(f"   Error Type: {type(e).__name__}")
        logger.error(f"   Error Message: {str(e)}")
        logger.error(f"   Traceback:\n{traceback.format_exc()}")
        
        raise HTTPException(
            status_code=500,
            detail={
                "error": "Internal server error",
                "type": type(e).__name__,
                "message": str(e)
            }
        )

@router.get("/history")
def get_fact_check_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    fact_checks = db.query(FactCheck).filter(
        FactCheck.user_id == current_user.id
    ).all()
    
    return fact_checks

@router.get("/metrics")
async def get_metrics(
    ai_service: AIService = Depends(get_ai_service),
    current_user: User = Depends(get_current_user)
):
    """
    Get system performance metrics.
    Shows cache efficiency, processing times, and request statistics.
    """
    metrics = ai_service.get_metrics()
    
    return {
        "status": "healthy",
        "metrics": metrics,
        "configuration": {
            "cache_enabled": settings.ENABLE_CACHE,
            "cache_ttl_hours": settings.CACHE_TTL_HOURS,
            "rate_limit_per_minute": settings.RATE_LIMIT_PER_MINUTE,
            "max_content_length": settings.MAX_CONTENT_LENGTH,
            "max_images_per_request": settings.MAX_IMAGES_PER_REQUEST
        },
        "timestamp": datetime.now().isoformat()
    }