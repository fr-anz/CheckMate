from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Table, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from src.core.database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    username = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    created_at = Column(DateTime, default=func.now(), nullable=False)
    last_login = Column(DateTime, nullable=True)
    role = Column(String(50), default="user", nullable=False)
    
    fact_checks = relationship("FactCheck", back_populates="user")
    reports = relationship("Report", back_populates="user")

class ContentType(Base):
    __tablename__ = "content_types"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True)
    description = Column(String, nullable=True)

class Source(Base):
    __tablename__ = "sources"
    
    id = Column(Integer, primary_key=True, index=True)
    domain = Column(String, index=True)
    name = Column(String)
    credibility_score = Column(Float)
    verified_at = Column(DateTime, default=func.now())
    category_id = Column(Integer, ForeignKey("source_categories.id"))
    
    category = relationship("SourceCategory", back_populates="sources")
    fact_checks = relationship("FactCheckSource", back_populates="source")

class SourceCategory(Base):
    __tablename__ = "source_categories"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True)
    description = Column(String, nullable=True)
    
    sources = relationship("Source", back_populates="category")

class FactCheck(Base):
    __tablename__ = "fact_checks"
    
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    content_type_id = Column(Integer, ForeignKey("content_types.id"))
    content_hash = Column(String, index=True)
    content_text = Column(String, nullable=True)
    content_url = Column(String, nullable=True)
    language = Column(String)
    credibility_score = Column(Float)
    created_at = Column(DateTime, default=func.now())
    status = Column(String)
    ai_analysis = Column(JSON, nullable=True)
    image_hash = Column(String, nullable=True)
    source_urls = Column(JSON, nullable=True)
    verification_details = Column(JSON, nullable=True)
    
    user = relationship("User", back_populates="fact_checks")
    content_type = relationship("ContentType")
    sources = relationship("FactCheckSource", back_populates="fact_check")
    reports = relationship("Report", back_populates="fact_check")

class FactCheckSource(Base):
    __tablename__ = "fact_check_sources"
    
    id = Column(Integer, primary_key=True, index=True)
    fact_check_id = Column(Integer, ForeignKey("fact_checks.id"))
    source_id = Column(Integer, ForeignKey("sources.id"))
    relevance_score = Column(Float)
    
    fact_check = relationship("FactCheck", back_populates="sources")
    source = relationship("Source", back_populates="fact_checks")

class Report(Base):
    __tablename__ = "reports"
    
    id = Column(Integer, primary_key=True, index=True)
    fact_check_id = Column(Integer, ForeignKey("fact_checks.id"))
    user_id = Column(Integer, ForeignKey("users.id"))
    reason = Column(String)
    status = Column(String)
    created_at = Column(DateTime, default=func.now())
    
    fact_check = relationship("FactCheck", back_populates="reports")
    user = relationship("User", back_populates="reports")