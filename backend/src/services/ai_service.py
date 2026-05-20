from azure.ai.vision.imageanalysis import ImageAnalysisClient
from azure.ai.vision.imageanalysis.models import VisualFeatures
from azure.core.credentials import AzureKeyCredential
from openai import AsyncAzureOpenAI
from src.core.config import settings
import requests
import base64
import io
from PIL import Image
from typing import Dict, Any, List, Tuple, Optional
import json
import hashlib
import re
import html
import traceback
import inspect
from bs4 import BeautifulSoup
from urllib.parse import urlparse
import hashlib
import time
from datetime import datetime, timedelta

class AIService:
    def __init__(self):
        # Initialize Azure OpenAI (async client)
        self.openai_client = AsyncAzureOpenAI(
            api_key=settings.AZURE_OPENAI_KEY,
            api_version=settings.AZURE_OPENAI_VERSION,
            azure_endpoint=settings.AZURE_OPENAI_ENDPOINT
        )
        
        # Initialize Azure Vision Image Analysis
        self.vision_client = ImageAnalysisClient(
            endpoint=settings.AZURE_VISION_ENDPOINT,
            credential=AzureKeyCredential(settings.AZURE_VISION_KEY)
        )
        
        # URL regex pattern
        self.url_pattern = re.compile(
            r'http[s]?://(?:[a-zA-Z]|[0-9]|[$-_@.&+]|[!*\\(\\),]|(?:%[0-9a-fA-F][0-9a-fA-F]))+'
        )
        
        # Cache system
        self.cache = {}  # Simple in-memory cache for prototype
        self.cache_ttl = timedelta(hours=settings.CACHE_TTL_HOURS)
        
        # Metrics tracking
        self.metrics = {
            "total_requests": 0,
            "cache_hits": 0,
            "total_processing_time": 0,
            "text_requests": 0,
            "image_requests": 0,
            "post_requests": 0
        }
    
    def _get_cache_key(self, content: str, content_type: str) -> str:
        """Generate cache key from content"""
        return hashlib.sha256(f"{content_type}:{content}".encode()).hexdigest()
    
    def _get_cached_result(self, cache_key: str) -> Optional[Dict[str, Any]]:
        """Check if result exists in cache and is still valid"""
        if not settings.ENABLE_CACHE:
            return None
            
        if cache_key in self.cache:
            cached_data, timestamp = self.cache[cache_key]
            if datetime.now() - timestamp < self.cache_ttl:
                return cached_data
            else:
                del self.cache[cache_key]  # Remove expired cache
        return None
    
    def _set_cache(self, cache_key: str, result: Dict[str, Any]):
        """Store result in cache"""
        if settings.ENABLE_CACHE:
            self.cache[cache_key] = (result, datetime.now())
    
    def _normalize_credibility_score(self, score: Any) -> float:
        """
        Normalize credibility score to be strictly between 0-100 with 2 decimal places.
        Ensures accuracy and consistency across all fact-checks.
        """
        try:
            # Convert to float
            if isinstance(score, str):
                score = float(score)
            elif not isinstance(score, (int, float)):
                score = 50.0  # Default to neutral if invalid
            
            # Clamp between 0 and 100
            score = max(0.0, min(100.0, float(score)))
            
            # Round to 2 decimal places for accuracy
            return round(score, 2)
        except (ValueError, TypeError):
            # Return neutral score if conversion fails
            return 50.00
    
    def get_metrics(self) -> Dict[str, Any]:
        """Get current metrics"""
        total_reqs = max(self.metrics["total_requests"], 1)  # Avoid division by zero
        return {
            "total_requests": self.metrics["total_requests"],
            "cache_hits": self.metrics["cache_hits"],
            "cache_hit_rate": f"{(self.metrics['cache_hits'] / total_reqs * 100):.1f}%",
            "avg_processing_time": f"{(self.metrics['total_processing_time'] / total_reqs):.2f}s",
            "request_breakdown": {
                "text": self.metrics["text_requests"],
                "image": self.metrics["image_requests"],
                "post": self.metrics["post_requests"]
            },
            "cache_size": len(self.cache)
        }

    def extract_urls(self, text: str) -> List[str]:
        """Extract URLs from text and validate them."""
        urls = self.url_pattern.findall(text)
        validated_urls = []
        for url in urls:
            try:
                parsed = urlparse(url)
                if parsed.scheme in ['http', 'https'] and parsed.netloc:
                    validated_urls.append(url)
            except Exception:
                continue
        return validated_urls

    async def extract_claim_from_url(self, url: str) -> Optional[Dict[str, Any]]:
        """Extract and validate claims from a given URL."""
        try:
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
            response = requests.get(url, headers=headers, timeout=10)
            response.raise_for_status()
            
            # Parse HTML content
            soup = BeautifulSoup(response.text, 'html.parser')
            
            # Remove script and style elements
            for script in soup(["script", "style"]):
                script.decompose()
            
            # Get page title and text content
            title = soup.title.string if soup.title else ""
            
            # Extract main content (prioritize article or main content)
            main_content = ""
            for tag in ['article', 'main', '[role="main"]']:
                content = soup.find(tag)
                if content:
                    main_content = content.get_text(strip=True)
                    break
            
            if not main_content:
                # Fallback to body content
                main_content = soup.get_text(strip=True)
            
            # Clean and truncate content
            main_content = ' '.join(main_content.split())[:5000]  # Limit content length
            
            # Extract claim using GPT-4
            claim_extraction = await self.openai_client.chat.completions.create(
                model=settings.AZURE_OPENAI_DEPLOYMENT,
                messages=[
                    {
                        "role": "system",
                        "content": """Extract the main factual claim from the provided web content. 
                        Return in JSON format:
                        {
                            "claim": "The main factual claim",
                            "confidence": 0-1 (how clearly the claim is stated),
                            "source_quality": 0-1 (credibility assessment of the source),
                            "timestamp": "date or time reference if mentioned",
                            "key_entities": ["list", "of", "key", "entities"]
                        }"""
                    },
                    {
                        "role": "user",
                        "content": f"Title: {title}\n\nContent: {main_content}"
                    }
                ],
                temperature=0.1,
                max_tokens=500,
                response_format={ "type": "json_object" }
            )
            
            extracted_info = json.loads(claim_extraction.choices[0].message.content)
            return {
                "url": url,
                "title": title,
                "extracted_claim": extracted_info["claim"],
                "confidence": extracted_info["confidence"],
                "source_quality": extracted_info["source_quality"],
                "timestamp": extracted_info["timestamp"],
                "key_entities": extracted_info["key_entities"]
            }
            
        except Exception as e:
            print(f"Error extracting claim from URL {url}: {str(e)}")
            return None
        
    def search_google(self, query: str, num_results: int = 5) -> List[Dict[str, Any]]:
        """
        Search Google using Custom Search API
        """
        # Filter out invalid search queries
        if not query or query.strip() in ["TEXT", "VisualFeatures.TEXT", "<VisualFeatures.TEXT: 'TEXT'>", ""]:
            return []
        
        url = "https://www.googleapis.com/customsearch/v1"
        params = {
            'key': settings.GOOGLE_SEARCH_ENGINE_API_KEY,
            'cx': settings.GOOGLE_SEARCH_ENGINE_ID,
            'q': query,
            'num': num_results
        }
        
        try:
            response = requests.get(url, params=params)
            if response.status_code != 200:
                print(f"Google Search API error: {response.status_code} for query: {query}")
                return []
                
            results = response.json()
            if 'items' not in results:
                return []
                
            return [{
                'title': item.get('title', ''),
                'link': item.get('link', ''),
                'snippet': item.get('snippet', ''),
                'source': 'Google Search'
            } for item in results['items']]
        except Exception as e:
            print(f"Error in search_google: {str(e)} for query: {query}")
            return []

    async def verify_text_content(self, text: str, language: str = None) -> Dict[str, Any]:
        """Verify text content using AI and search services"""
        start_time = time.time()
        self.metrics["total_requests"] += 1
        self.metrics["text_requests"] += 1
        
        try:
            # Check cache first
            cache_key = self._get_cache_key(text, "text")
            cached_result = self._get_cached_result(cache_key)
            if cached_result:
                self.metrics["cache_hits"] += 1
                cached_result["from_cache"] = True
                processing_time = time.time() - start_time
                self.metrics["total_processing_time"] += processing_time
                return cached_result
            
            # Extract URLs from the text
            urls = self.extract_urls(text)
            url_claims = []
            
            # Process any URLs found in the text
            for url in urls:
                claim_info = await self.extract_claim_from_url(url)
                if claim_info:
                    url_claims.append(claim_info)
            
            # First, validate if the text is a factual claim
            claim_validation = await self.openai_client.chat.completions.create(
                model=settings.AZURE_OPENAI_DEPLOYMENT,
                messages=[
                    {
                        "role": "system",
                        "content": """You are a claim validation assistant. Analyze the input text and determine if it's a factual claim that can be verified.
                        
                        Return response in this JSON format:
                        {
                            "is_claim": boolean,
                            "claim_type": "FACT|OPINION|QUESTION|STATEMENT|PERSONAL|PREDICTION|HYPOTHETICAL|VAGUE|OTHER",
                            "reasoning": "Brief explanation of why this is or isn't a verifiable claim",
                            "recommendation": "Specific guidance on how to rephrase as a verifiable claim if not valid"
                        }
                        
                        Claim types:
                        - FACT: Objectively verifiable statement with specific details
                        - OPINION: Subjective statements or personal views
                        - QUESTION: Queries rather than statements
                        - STATEMENT: General statements without verifiable elements
                        - PERSONAL: Personal experiences or anecdotes
                        - PREDICTION: Future events or outcomes
                        - HYPOTHETICAL: What-if scenarios or possibilities
                        - VAGUE: Lacks specific, verifiable details
                        - OTHER: Other non-verifiable content
                        
                        Examples of valid claims:
                        - "Manila is the capital of Philippines" (FACT)
                        - "The Earth orbits the Sun" (FACT)
                        - "COVID-19 was first reported in Wuhan in December 2019" (FACT)
                        
                        Examples of invalid claims with recommendations:
                        - "I think pizza is delicious" (OPINION)
                          Recommendation: "Italian pizza was invented in Naples in the 18th century"
                        - "What is the capital of France?" (QUESTION)
                          Recommendation: "Paris is the capital of France"
                        - "I went to the store yesterday" (PERSONAL)
                          Recommendation: "The store X on Street Y is open 24 hours"
                        - "The weather will be nice tomorrow" (PREDICTION)
                          Recommendation: "The temperature yesterday was 25°C"
                        - "If I were rich..." (HYPOTHETICAL)
                          Recommendation: "The richest person in the world has a net worth of X"
                        - "Technology is advancing" (VAGUE)
                          Recommendation: "The number of smartphone users increased by X% in 2023\""""
                    },
                    {"role": "user", "content": text}
                ],
                temperature=0.1,
                max_tokens=500,
                response_format={ "type": "json_object" }
            )
            
            validation_result = json.loads(claim_validation.choices[0].message.content)
            
            if not validation_result.get("is_claim"):
                error_response = {
                    "error": "Not a verifiable claim",
                    "details": {
                        "type": validation_result.get("claim_type", "OTHER"),
                        "explanation": validation_result.get("reasoning", "Input is not a verifiable factual claim."),
                        "recommendation": validation_result.get("recommendation", "Please provide a specific factual statement that can be verified.")
                    }
                }
                
                # If we found URLs, add their extracted claims even if the main text isn't a claim
                if url_claims:
                    error_response["reference_claims"] = url_claims
                    error_response["details"]["recommendation"] += "\n\nHowever, we found and analyzed the following referenced URLs."
                
                return error_response

            # If it is a claim, proceed with initial fact check
            initial_check = await self.openai_client.chat.completions.create(
                model=settings.AZURE_OPENAI_DEPLOYMENT,
                messages=[
                    {
                        "role": "system",
                        "content": """You are a fact-checking assistant specialized in analyzing claims in both English and Filipino.
                        Analyze the claim's accuracy based on your knowledge.
                        Be extremely critical and skeptical of any claim.
                        If you detect any inaccuracies, even minor ones, they should significantly impact the credibility score.
                        
                        Return response in this JSON format:
                        {
                            "initial_assessment": "Brief assessment of the claim",
                            "accuracy_concerns": ["List any potential inaccuracies or concerns"],
                            "preliminary_score": number (0-100)
                        }"""
                    },
                    {"role": "user", "content": text}
                ],
                temperature=0.1,
                max_tokens=500,
                response_format={ "type": "json_object" }
            )

            # Get search results for verification
            search_results = self.search_google(text)
            
            # Format search results for GPT context
            search_context = "\n\nRelevant sources found:\n"
            for idx, result in enumerate(search_results, 1):
                search_context += f"{idx}. {result['title']}\n   URL: {result['link']}\n   Summary: {result['snippet']}\n"

            # Final analysis with GPT-4 using both initial assessment and search results
            final_analysis = await self.openai_client.chat.completions.create(
                model=settings.AZURE_OPENAI_DEPLOYMENT,
                messages=[
                    {
                        "role": "system",
                        "content": """You are a highly critical fact-checking assistant. Based on your knowledge and the provided sources, 
                        perform a thorough fact-check analysis. Be extremely strict with accuracy - any inconsistencies or inaccuracies 
                        should severely impact the credibility score.

                        Return response as a JSON object with this exact structure:
                        {
                            "credibility_score": <number 0-100>,
                            "analysis": {
                                "summary_en": "<Detailed English analysis>",
                                "summary_fil": "<Detailed Filipino analysis>",
                                "key_findings": [
                                    "List ALL findings, especially inaccuracies"
                                ],
                                "verification_status": "VERIFIED|MOSTLY_VERIFIED|PARTIALLY_VERIFIED|MOSTLY_FALSE|FALSE",
                                "inaccuracies": [
                                    "List of specific inaccuracies found"
                                ],
                                "context_issues": [
                                    "List of missing or problematic context"
                                ]
                            },
                            "sources": [
                                {
                                    "url": "<source_url>",
                                    "title": "<source_title>",
                                    "credibility": "<HIGH|MEDIUM|LOW>",
                                    "contradictions": "Note any contradictions with the claim",
                                    "supporting_evidence": "Evidence that supports the claim"
                                }
                            ],
                            "confidence_explanation": "Detailed explanation of score deductions"
                        }

                        Scoring Guidelines (BE EXTREMELY STRICT):
                        - Start at 100 points
                        - Deduct 20-40 points for each major inaccuracy or false statement
                        - Deduct 10-20 points for each minor inaccuracy or misleading element
                        - Deduct 10-30 points for missing crucial context that changes meaning
                        - Deduct 10-20 points for each unreliable or questionable source
                        - Deduct 5-15 points for each contradiction between sources
                        - If any part is demonstrably false, score MUST be below 30
                        - If mostly false with small true elements, score MUST be 10-30
                        - If completely false/fabricated, score MUST be 0-10
                        - If partially true but misleading, score MUST be 30-50
                        - If mostly true with minor issues, score can be 60-80
                        - If fully verified without issues, score can be 90-100
                        
                        IMPORTANT: Return credibility_score as a precise number (e.g., 45.5, 72.25, 8.0)"""
                    },
                    {"role": "user", "content": f"Claim to verify: {text}\n\nInitial assessment: {initial_check.choices[0].message.content}\n\nSearch results:\n{search_context}"}
                ],
                temperature=0.1,
                max_tokens=2000,
                response_format={ "type": "json_object" }
            )
            
            # Parse and structure the response
            try:
                result = json.loads(final_analysis.choices[0].message.content)
                result["language"] = language or "en"
                result["from_cache"] = False
                
                # Normalize credibility score to 0-100 range with 2 decimal places
                if not result.get("credibility_score"):
                    result["credibility_score"] = 50.00
                else:
                    result["credibility_score"] = self._normalize_credibility_score(result["credibility_score"])
                
                # Cache the result before returning
                self._set_cache(cache_key, result)
                
                # Update metrics
                processing_time = time.time() - start_time
                self.metrics["total_processing_time"] += processing_time
                
                return result
            except json.JSONDecodeError:
                # Fallback structure if JSON parsing fails
                return {
                    "credibility_score": 50.00,
                    "analysis": {
                        "summary_en": "Error processing analysis",
                        "summary_fil": "May error sa pagsusuri",
                        "key_findings": ["Analysis processing error"],
                        "verification_status": "UNVERIFIED"
                    },
                    "sources": search_results,
                    "confidence_explanation": "Error in processing analysis",
                    "language": language or "en"
                }
        except Exception as e:
            processing_time = time.time() - start_time
            self.metrics["total_processing_time"] += processing_time
            return {
                "error": str(e),
                "language": language or "en",
                "credibility_score": 0.00,
                "sources": [],
                "analysis": None
            }
        except Exception as e:
            return {"error": str(e)}

    async def verify_image_content(self, image_url: str, context_text: str = None) -> Dict[str, Any]:
        """Verify image content using Computer Vision and AI services"""
        start_time = time.time()
        self.metrics["total_requests"] += 1
        self.metrics["image_requests"] += 1
        
        try:
            # Extract URL if text + URL is provided
            # E.g., "Check this image: https://example.com/image.jpg"
            urls_in_text = self.extract_urls(image_url)
            if urls_in_text:
                # Use the first URL found
                actual_image_url = urls_in_text[0]
                # The rest is context text
                if image_url != actual_image_url:
                    context_text = image_url.replace(actual_image_url, "").strip()
            else:
                actual_image_url = image_url
            
            # Check cache first
            cache_key = self._get_cache_key(f"{actual_image_url}:{context_text or ''}", "image")
            cached_result = self._get_cached_result(cache_key)
            if cached_result:
                self.metrics["cache_hits"] += 1
                cached_result["from_cache"] = True
                processing_time = time.time() - start_time
                self.metrics["total_processing_time"] += processing_time
                return cached_result
            
            # Download image data for Vision API (new SDK requires image_data, not URL)
            import requests
            from azure.core.exceptions import HttpResponseError
            
            try:
                image_response = requests.get(actual_image_url)
                image_response.raise_for_status()
                image_data = image_response.content
            except Exception as e:
                print(f"Error downloading image from {actual_image_url}: {e}")
                return {
                    "error": f"Failed to download image: {str(e)}",
                    "image_url": actual_image_url
                }
            
            # Try to analyze with Azure Vision
            try:
                vision_response = self.vision_client.analyze(
                    image_data=image_data,
                    visual_features=[
                        VisualFeatures.CAPTION,
                        VisualFeatures.OBJECTS,
                        VisualFeatures.READ,  # Changed from TEXT to READ for OCR
                        VisualFeatures.TAGS
                    ]
                )
            except HttpResponseError as e:
                # Handle Vision API errors (invalid size, format, etc.)
                error_msg = str(e)
                print(f"Error in verify_image_content: {error_msg}")
                print(f"Error type: {type(e).__name__}")
                
                # Return error instead of raising
                return {
                    "error": f"Image analysis failed: {error_msg}",
                    "image_url": actual_image_url,
                    "error_type": "InvalidImageSize" if "InvalidImageSize" in error_msg else "VisionAPIError"
                }

            # Analyze image with Azure Computer Vision
            def safe_caption(vr):
                try:
                    # try .caption.text
                    if getattr(vr, "caption", None):
                        cap = vr.caption
                        return getattr(cap, "text", str(cap))
                    # try .captions list
                    if getattr(vr, "captions", None):
                        caps = vr.captions
                        if isinstance(caps, (list, tuple)) and len(caps) > 0:
                            first = caps[0]
                            return getattr(first, "text", str(first))
                    return ""
                except Exception:
                    return ""
            
            def safe_objects(vr):
                try:
                    objs = getattr(vr, "objects", None)
                    if objs:
                        return [getattr(o, "name", str(o)) for o in objs]
                    # sometimes objects might be attr-like
                    return []
                except Exception:
                    return []
                
            def safe_text(vr):
                try:
                    # Try to get the actual OCR/text detection results
                    # Different SDK versions have different structures
                    
                    # Try read_result first (newer SDK)
                    if hasattr(vr, "read"):
                        read_result = getattr(vr, "read", None)
                        if read_result and hasattr(read_result, "blocks"):
                            blocks = read_result.blocks
                            if blocks:
                                texts = []
                                for block in blocks:
                                    if hasattr(block, "lines"):
                                        for line in block.lines:
                                            if hasattr(line, "text"):
                                                texts.append(line.text)
                                if texts:
                                    return " ".join(texts)
                    
                    # Try text attribute (older SDK)
                    txt = getattr(vr, "text", None)
                    if txt:
                        # Check if it has content property
                        if hasattr(txt, "content"):
                            content = getattr(txt, "content", None)
                            if content:
                                return str(content)
                        
                        # Check if it has lines property
                        if hasattr(txt, "lines"):
                            lines = getattr(txt, "lines", None)
                            if lines and isinstance(lines, (list, tuple)):
                                texts = []
                                for line in lines:
                                    if hasattr(line, "text"):
                                        texts.append(line.text)
                                    else:
                                        texts.append(str(line))
                                if texts:
                                    return " ".join(texts)
                        
                        # Check if it's a list/tuple directly
                        if isinstance(txt, (list, tuple)):
                            return " ".join([str(x) for x in txt])
                        
                        # Last resort - convert to string but filter enums
                        txt_str = str(txt)
                        if txt_str and txt_str not in ["TEXT", "<VisualFeatures.TEXT: 'TEXT'>", "VisualFeatures.TEXT", "text"]:
                            return txt_str
                    
                    return ""
                except Exception as ex:
                    print(f"safe_text error: {ex}")
                    return ""
                
            def safe_tags(vr):
                try:
                    tags = getattr(vr, "tags", None)
                    if tags:
                        return [getattr(t, "name", str(t)) for t in tags]
                    return []
                except Exception:
                    return []
            
            # Build image analysis summary
            image_summary = {
                "caption": safe_caption(vision_response),
                "objects": safe_objects(vision_response),
                "text": safe_text(vision_response),
                "tags": safe_tags(vision_response)
            }
            
            print(f"DEBUG image_summary: {image_summary}")
            print(f"DEBUG image_summary['text']: '{image_summary['text']}' (type: {type(image_summary['text'])})")
            
            # Get AI analysis of the image content
            analysis_prompt = f"Analyze this image content:\n{json.dumps(image_summary, indent=2)}"
            if context_text:
                analysis_prompt += f"\n\nAdditional context from post/caption:\n{context_text}"
            
            completion = await self.openai_client.chat.completions.create(
                model=settings.AZURE_OPENAI_DEPLOYMENT,
                messages=[
                    {
                        "role": "system",
                        "content": """You are a fact-checking assistant. Analyze the image content and respond with a JSON object containing:

                        {
                            "image_content": "Description of what's in the image",
                            "credibility_score": number between 0-100 (use decimals for precision, e.g., 45.75),
                            "analysis": {
                                "summary_en": "Analysis in English",
                                "summary_fil": "Analysis in Filipino",
                                "key_findings": [
                                    "List of key findings about the image"
                                ],
                                "verification_status": "VERIFIED/POTENTIALLY_MANIPULATED/UNVERIFIED",
                                "concerns": "Any red flags or manipulation indicators"
                            },
                            "confidence_explanation": "Explanation of the credibility score and analysis"
                        }

                        Score guidelines (BE STRICT):
                        0-10: Clearly manipulated/fake (obvious editing, deepfake, fabricated)
                        11-30: Likely manipulated (suspicious elements, inconsistencies detected)
                        31-50: Suspicious/unclear authenticity (missing context, unverifiable claims)
                        51-70: Possibly authentic but with concerns (minor issues, needs verification)
                        71-90: Likely authentic with minor caveats (credible but not fully confirmed)
                        91-100: Verified authentic (confirmed by reliable sources, no manipulation)

                        Pay special attention to:
                        - Signs of photo manipulation, editing, or AI generation
                        - Misrepresentation or out-of-context usage
                        - Deepfakes or face swaps
                        - Misleading captions vs actual image content
                        
                        IMPORTANT: Return credibility_score as precise decimal (e.g., 25.50, 68.25)"""
                    },
                    {"role": "user", "content": analysis_prompt}
                ],
                temperature=0.1,
                max_tokens=1000,
                response_format={ "type": "json_object" }
            )
            
            # Parse the JSON response
            result = json.loads(completion.choices[0].message.content)
            result["from_cache"] = False
            
            # Normalize credibility score to 0-100 range with 2 decimal places
            if result.get("credibility_score"):
                result["credibility_score"] = self._normalize_credibility_score(result["credibility_score"])
            else:
                result["credibility_score"] = 50.00  # Default to neutral if missing
            
            # Search for relevant context - try multiple sources in priority order
            search_query = None
            
            # 1. Try context text (e.g., caption provided by user)
            if context_text and len(context_text.strip()) > 10:
                search_query = context_text
            
            # 2. Try extracted text from image (OCR)
            if not search_query:
                extracted_text = image_summary.get("text", "")
                if extracted_text and extracted_text not in ["TEXT", "VisualFeatures.TEXT", "<VisualFeatures.TEXT: 'TEXT'>", ""]:
                    search_query = extracted_text
            
            # 3. Try image caption generated by Azure Vision
            if not search_query:
                caption = image_summary.get("caption", "")
                if caption and len(caption) > 10:
                    search_query = caption
            
            # Perform search if we have a query
            if search_query:
                search_results = self.search_google(search_query)
                result["sources"] = search_results
            else:
                result["sources"] = []
            
            # Cache the result
            self._set_cache(cache_key, result)
            
            # Update metrics
            processing_time = time.time() - start_time
            self.metrics["total_processing_time"] += processing_time
            
            return result
        except Exception as e:
            processing_time = time.time() - start_time
            self.metrics["total_processing_time"] += processing_time
            print(f"Error in verify_image_content: {str(e)}")
            print(f"Error type: {type(e).__name__}")
            import traceback
            traceback.print_exc()
            return {
                "error": str(e),
                "credibility_score": 0.00,
                "sources": [],
                "analysis": None
            }

    async def verify_combined_content(self, text: str = None, image_urls: List[str] = None, language: str = None) -> Dict[str, Any]:
        """
        Verify content that combines text and/or multiple images (like an FB post).
        Handles:
        - Text with embedded URLs
        - Text + images
        - Multiple images
        - Just images
        """
        start_time = time.time()
        self.metrics["total_requests"] += 1
        self.metrics["post_requests"] += 1
        
        try:
            # Check cache first
            cache_content = f"{text or ''}:{','.join(image_urls or [])}"
            cache_key = self._get_cache_key(cache_content, "post")
            cached_result = self._get_cached_result(cache_key)
            if cached_result:
                self.metrics["cache_hits"] += 1
                cached_result["from_cache"] = True
                processing_time = time.time() - start_time
                self.metrics["total_processing_time"] += processing_time
                return cached_result
            
            results = {
                "text_analysis": None,
                "image_analyses": [],
                "url_claims": [],
                "combined_credibility_score": 0.0,
                "language": language or "en"
            }
            
            # Process text if provided
            if text:
                # First extract and analyze any URLs in the text
                urls = self.extract_urls(text)
                for url in urls:
                    claim_info = await self.extract_claim_from_url(url)
                    if claim_info:
                        results["url_claims"].append(claim_info)
                
                # Then analyze the text itself
                text_result = await self.verify_text_content(text, language)
                results["text_analysis"] = text_result
            
            # Process images if provided
            if image_urls:
                for idx, image_url in enumerate(image_urls):
                    try:
                        # Pass text as context for image analysis
                        image_result = await self.verify_image_content(image_url, context_text=text)
                        
                        # Check if the result is an error
                        if image_result and "error" in image_result:
                            print(f"Skipping failed image {idx + 1}: {image_result.get('error')}")
                            results["image_analyses"].append({
                                "image_index": idx + 1,
                                "url": image_url,
                                "error": image_result.get("error"),
                                "skipped": True
                            })
                        else:
                            results["image_analyses"].append({
                                "image_index": idx + 1,
                                "url": image_url,
                                "analysis": image_result
                            })
                    except Exception as e:
                        print(f"Exception processing image {idx + 1}: {str(e)}")
                        results["image_analyses"].append({
                            "image_index": idx + 1,
                            "url": image_url,
                            "error": str(e),
                            "skipped": True
                        })
            
            # Calculate combined credibility score with proper normalization
            scores = []
            
            if results["text_analysis"] and not results["text_analysis"].get("error"):
                text_score = results["text_analysis"].get("credibility_score", 50.0)
                scores.append(self._normalize_credibility_score(text_score))
            
            # Only include successfully analyzed images in scoring
            for img_analysis in results["image_analyses"]:
                if "analysis" in img_analysis and not img_analysis.get("skipped"):
                    analysis_data = img_analysis["analysis"]
                    if not analysis_data.get("error"):
                        img_score = analysis_data.get("credibility_score", 50.0)
                        scores.append(self._normalize_credibility_score(img_score))
            
            if scores:
                # Calculate weighted average and normalize
                avg_score = sum(scores) / len(scores)
                results["combined_credibility_score"] = self._normalize_credibility_score(avg_score)
            else:
                results["combined_credibility_score"] = 50.00
            
            # Create comprehensive summary using GPT
            # Only include successfully analyzed images
            successful_images = [
                img for img in results["image_analyses"] 
                if "analysis" in img and not img.get("skipped") and not img["analysis"].get("error")
            ]
            
            summary_data = {
                "text_provided": text is not None,
                "images_count": len(image_urls) if image_urls else 0,
                "images_analyzed": len(successful_images),
                "images_failed": len([img for img in results["image_analyses"] if img.get("skipped")]),
                "urls_found": len(results["url_claims"]),
                "text_credibility": results["text_analysis"].get("credibility_score") if results["text_analysis"] and not results["text_analysis"].get("error") else None,
                "image_credibilities": [
                    img["analysis"].get("credibility_score") 
                    for img in successful_images 
                    if img["analysis"].get("credibility_score") is not None
                ],
                "text_findings": results["text_analysis"].get("analysis", {}).get("key_findings", []) if results["text_analysis"] and not results["text_analysis"].get("error") else [],
                "image_findings": [
                    img["analysis"].get("analysis", {}).get("key_findings", []) 
                    for img in successful_images 
                    if img["analysis"].get("analysis")
                ]
            }
            
            comprehensive_analysis = await self.openai_client.chat.completions.create(
                model=settings.AZURE_OPENAI_DEPLOYMENT,
                messages=[
                    {
                        "role": "system",
                        "content": """You are a fact-checking assistant analyzing a social media post that may contain text and/or images.
                        Provide a comprehensive analysis combining all elements. BE EXTREMELY STRICT with scoring.
                        
                        Return response as JSON:
                        {
                            "overall_verdict": "VERIFIED|MOSTLY_VERIFIED|PARTIALLY_VERIFIED|MOSTLY_FALSE|FALSE|UNVERIFIED",
                            "credibility_score": number (0-100 with decimals, e.g., 35.75),
                            "analysis": {
                                "summary_en": "Comprehensive English summary",
                                "summary_fil": "Comprehensive Filipino summary",
                                "key_findings": ["Combined key findings from all content"],
                                "cross_reference_notes": "How text and images relate/contradict",
                                "verification_status": "Overall verification status"
                            },
                            "sources": [],
                            "confidence_explanation": "Detailed explanation of the overall assessment"
                        }
                        
                        Consider and BE STRICT:
                        - Do images support or contradict the text? (Deduct 30-50 if contradictory)
                        - Are there inconsistencies between multiple images? (Deduct 20-40 per inconsistency)
                        - Do URLs provide credible sources? (Add 10-20 if credible, deduct 10-30 if not)
                        - Is the overall message misleading even if individual parts are true? (Deduct 40-60)
                        - Are images manipulated or out of context? (Deduct 40-70)
                        - Is the claim verifiable with evidence? (Add 20-40 if yes, deduct 30-50 if no)
                        
                        Score ranges:
                        0-15: Completely false/fabricated
                        16-35: Mostly false with misleading elements
                        36-55: Partially true but significantly misleading
                        56-75: Mostly true but missing context or minor issues
                        76-90: Verified with minor caveats
                        91-100: Fully verified and accurate
                        
                        IMPORTANT: Return precise decimal scores (e.g., 42.50, 68.25)"""
                    },
                    {"role": "user", "content": f"Analyze this combined content:\n{json.dumps(summary_data, indent=2)}\n\nText: {text}\n\nDetailed results:\n{json.dumps(results, indent=2, default=str)}"}
                ],
                temperature=0.1,
                max_tokens=2000,
                response_format={"type": "json_object"}
            )
            
            comprehensive_result = json.loads(comprehensive_analysis.choices[0].message.content)
            
            # Normalize credibility score to ensure 0-100 range with 2 decimals
            comprehensive_result["credibility_score"] = self._normalize_credibility_score(
                comprehensive_result.get("credibility_score", 50.00)
            )
            
            # Combine all sources
            all_sources = []
            if results["text_analysis"]:
                all_sources.extend(results["text_analysis"].get("sources", []))
            for img_analysis in results["image_analyses"]:
                if "analysis" in img_analysis:
                    all_sources.extend(img_analysis["analysis"].get("sources", []))
            
            comprehensive_result["sources"] = all_sources
            comprehensive_result["detailed_breakdown"] = results
            comprehensive_result["language"] = language or "en"
            comprehensive_result["from_cache"] = False
            
            # Cache the result
            self._set_cache(cache_key, comprehensive_result)
            
            # Update metrics
            processing_time = time.time() - start_time
            self.metrics["total_processing_time"] += processing_time
            
            return comprehensive_result
            
        except Exception as e:
            processing_time = time.time() - start_time
            self.metrics["total_processing_time"] += processing_time
            return {
                "error": str(e),
                "credibility_score": 0.00,
                "sources": [],
                "analysis": None
            }

    def _calculate_credibility_score(self, search_results) -> float:
        """Calculate credibility score based on search results"""
        # Implement scoring logic based on source reliability and content similarity
        # This is a simplified version
        score = 0.0
        count = 0
        
        for result in search_results:
            if hasattr(result, 'score'):
                score += result.score
                count += 1
        
        return score / count if count > 0 else 0.0