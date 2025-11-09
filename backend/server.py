from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    coins: int = 100
    level: int = 1
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    name: str

class Building(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    building_type: str  # laboratory, chemistry_lab, biology_center, quiz_hall
    level: int = 1
    position: int  # grid position
    unlocked: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class BuildingCreate(BaseModel):
    user_id: str
    building_type: str
    position: int

class BuildingUpgrade(BaseModel):
    building_id: str
    user_id: str

class Lesson(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    building_type: str
    topic: str
    title: str
    content: str
    level: int
    coin_reward: int = 10

class Quiz(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    building_type: str
    topic: str
    question: str
    options: List[str]
    correct_answer: int  # index of correct option
    level: int
    coin_reward: int = 20

class QuizSubmission(BaseModel):
    quiz_id: str
    user_id: str
    selected_answer: int

class UserProgress(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    lesson_id: Optional[str] = None
    quiz_id: Optional[str] = None
    completed: bool = True
    completed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


# Initialize default lessons and quizzes
async def init_default_content():
    # Check if content already exists
    lesson_count = await db.lessons.count_documents({})
    if lesson_count == 0:
        default_lessons = [
            # Physics Lessons
            {
                "id": str(uuid.uuid4()),
                "building_type": "laboratory",
                "topic": "Physics",
                "title": "Newton's Laws of Motion",
                "content": "Newton's First Law: An object at rest stays at rest, and an object in motion stays in motion unless acted upon by an external force. This is also known as the law of inertia.\n\nNewton's Second Law: Force equals mass times acceleration (F = ma). This means heavier objects require more force to accelerate.\n\nNewton's Third Law: For every action, there is an equal and opposite reaction. When you push on a wall, the wall pushes back with equal force.",
                "level": 1,
                "coin_reward": 10
            },
            {
                "id": str(uuid.uuid4()),
                "building_type": "laboratory",
                "topic": "Physics",
                "title": "Energy and Work",
                "content": "Energy is the ability to do work. There are many forms of energy including kinetic energy (energy of motion) and potential energy (stored energy).\n\nWork is done when a force causes an object to move. Work = Force × Distance.\n\nThe Law of Conservation of Energy states that energy cannot be created or destroyed, only transformed from one form to another.",
                "level": 2,
                "coin_reward": 15
            },
            # Chemistry Lessons
            {
                "id": str(uuid.uuid4()),
                "building_type": "chemistry_lab",
                "topic": "Chemistry",
                "title": "Atoms and Elements",
                "content": "Atoms are the basic building blocks of matter. They consist of protons (positive charge), neutrons (no charge), and electrons (negative charge).\n\nElements are pure substances made of only one type of atom. There are 118 known elements in the periodic table.\n\nThe atomic number tells you how many protons an atom has, which determines what element it is.",
                "level": 1,
                "coin_reward": 10
            },
            {
                "id": str(uuid.uuid4()),
                "building_type": "chemistry_lab",
                "topic": "Chemistry",
                "title": "Chemical Reactions",
                "content": "A chemical reaction occurs when substances combine or break apart to form new substances. The original substances are called reactants, and the new substances are called products.\n\nChemical equations show what happens in a reaction. For example: 2H₂ + O₂ → 2H₂O (hydrogen and oxygen combine to form water).\n\nReactions can be exothermic (release heat) or endothermic (absorb heat).",
                "level": 2,
                "coin_reward": 15
            },
            # Biology Lessons
            {
                "id": str(uuid.uuid4()),
                "building_type": "biology_center",
                "topic": "Biology",
                "title": "Cells: The Building Blocks of Life",
                "content": "Cells are the smallest units of life. All living things are made of one or more cells.\n\nThere are two main types of cells: prokaryotic (simple, no nucleus) and eukaryotic (complex, with nucleus).\n\nCells have many parts called organelles, each with specific functions. The nucleus controls the cell, mitochondria produce energy, and the cell membrane controls what enters and exits.",
                "level": 1,
                "coin_reward": 10
            },
            {
                "id": str(uuid.uuid4()),
                "building_type": "biology_center",
                "topic": "Biology",
                "title": "DNA and Genetics",
                "content": "DNA (Deoxyribonucleic Acid) is the molecule that carries genetic information in all living things. It has a double helix structure.\n\nGenes are segments of DNA that contain instructions for making proteins. These proteins determine your traits like eye color and height.\n\nYou inherit half your DNA from each parent, which is why you share characteristics with your family members.",
                "level": 2,
                "coin_reward": 15
            }
        ]
        await db.lessons.insert_many(default_lessons)
    
    quiz_count = await db.quizzes.count_documents({})
    if quiz_count == 0:
        default_quizzes = [
            # Physics Quizzes
            {
                "id": str(uuid.uuid4()),
                "building_type": "quiz_hall",
                "topic": "Physics",
                "question": "According to Newton's First Law, what happens to an object in motion?",
                "options": [
                    "It stops immediately",
                    "It stays in motion unless acted upon by a force",
                    "It speeds up automatically",
                    "It changes direction randomly"
                ],
                "correct_answer": 1,
                "level": 1,
                "coin_reward": 20
            },
            {
                "id": str(uuid.uuid4()),
                "building_type": "quiz_hall",
                "topic": "Physics",
                "question": "What is the formula for calculating work?",
                "options": [
                    "Work = Mass × Velocity",
                    "Work = Force × Distance",
                    "Work = Energy × Time",
                    "Work = Speed × Acceleration"
                ],
                "correct_answer": 1,
                "level": 1,
                "coin_reward": 20
            },
            # Chemistry Quizzes
            {
                "id": str(uuid.uuid4()),
                "building_type": "quiz_hall",
                "topic": "Chemistry",
                "question": "What are the three main parts of an atom?",
                "options": [
                    "Protons, electrons, and molecules",
                    "Neutrons, compounds, and ions",
                    "Protons, neutrons, and electrons",
                    "Elements, compounds, and mixtures"
                ],
                "correct_answer": 2,
                "level": 1,
                "coin_reward": 20
            },
            {
                "id": str(uuid.uuid4()),
                "building_type": "quiz_hall",
                "topic": "Chemistry",
                "question": "What is formed when hydrogen and oxygen combine in the reaction 2H₂ + O₂ → 2H₂O?",
                "options": [
                    "Carbon dioxide",
                    "Salt",
                    "Water",
                    "Oxygen gas"
                ],
                "correct_answer": 2,
                "level": 1,
                "coin_reward": 20
            },
            # Biology Quizzes
            {
                "id": str(uuid.uuid4()),
                "building_type": "quiz_hall",
                "topic": "Biology",
                "question": "What is the control center of a cell called?",
                "options": [
                    "Mitochondria",
                    "Nucleus",
                    "Cell membrane",
                    "Cytoplasm"
                ],
                "correct_answer": 1,
                "level": 1,
                "coin_reward": 20
            },
            {
                "id": str(uuid.uuid4()),
                "building_type": "quiz_hall",
                "topic": "Biology",
                "question": "What molecule carries genetic information in living things?",
                "options": [
                    "RNA",
                    "Protein",
                    "DNA",
                    "Carbohydrate"
                ],
                "correct_answer": 2,
                "level": 1,
                "coin_reward": 20
            }
        ]
        await db.quizzes.insert_many(default_quizzes)

@app.on_event("startup")
async def startup_event():
    await init_default_content()


# Routes
@api_router.get("/")
async def root():
    return {"message": "Science Clash API"}

# User routes
@api_router.post("/users", response_model=User)
async def create_user(input: UserCreate):
    # Check if user already exists
    existing_user = await db.users.find_one({"name": input.name}, {"_id": 0})
    if existing_user:
        if isinstance(existing_user['created_at'], str):
            existing_user['created_at'] = datetime.fromisoformat(existing_user['created_at'])
        return existing_user
    
    user_obj = User(**input.model_dump())
    doc = user_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.users.insert_one(doc)
    return user_obj

@api_router.get("/users/{user_id}", response_model=User)
async def get_user(user_id: str):
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if isinstance(user['created_at'], str):
        user['created_at'] = datetime.fromisoformat(user['created_at'])
    return user

@api_router.put("/users/{user_id}/coins")
async def update_user_coins(user_id: str, coins: int):
    result = await db.users.update_one(
        {"id": user_id},
        {"$set": {"coins": coins}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"success": True}

# Building routes
@api_router.post("/buildings", response_model=Building)
async def create_building(input: BuildingCreate):
    building_obj = Building(**input.model_dump())
    doc = building_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.buildings.insert_one(doc)
    return building_obj

@api_router.get("/buildings/{user_id}", response_model=List[Building])
async def get_user_buildings(user_id: str):
    buildings = await db.buildings.find({"user_id": user_id}, {"_id": 0}).to_list(100)
    for building in buildings:
        if isinstance(building['created_at'], str):
            building['created_at'] = datetime.fromisoformat(building['created_at'])
    return buildings

@api_router.post("/buildings/upgrade")
async def upgrade_building(input: BuildingUpgrade):
    building = await db.buildings.find_one({"id": input.building_id}, {"_id": 0})
    if not building:
        raise HTTPException(status_code=404, detail="Building not found")
    
    user = await db.users.find_one({"id": input.user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    current_level = building['level']
    upgrade_cost = 50 * current_level
    
    if user['coins'] < upgrade_cost:
        raise HTTPException(status_code=400, detail="Not enough coins")
    
    # Update building level
    await db.buildings.update_one(
        {"id": input.building_id},
        {"$set": {"level": current_level + 1}}
    )
    
    # Deduct coins
    await db.users.update_one(
        {"id": input.user_id},
        {"$set": {"coins": user['coins'] - upgrade_cost}}
    )
    
    return {"success": True, "new_level": current_level + 1, "coins_spent": upgrade_cost}

# Lesson routes
@api_router.get("/lessons", response_model=List[Lesson])
async def get_lessons(building_type: Optional[str] = None):
    query = {"building_type": building_type} if building_type else {}
    lessons = await db.lessons.find(query, {"_id": 0}).to_list(100)
    return lessons

@api_router.get("/lessons/{lesson_id}", response_model=Lesson)
async def get_lesson(lesson_id: str):
    lesson = await db.lessons.find_one({"id": lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    return lesson

@api_router.post("/lessons/complete")
async def complete_lesson(user_id: str, lesson_id: str):
    # Check if already completed
    existing = await db.progress.find_one({"user_id": user_id, "lesson_id": lesson_id})
    if existing:
        return {"success": True, "already_completed": True}
    
    lesson = await db.lessons.find_one({"id": lesson_id}, {"_id": 0})
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    # Award coins
    new_coins = user['coins'] + lesson['coin_reward']
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"coins": new_coins}}
    )
    
    # Record progress
    progress_obj = UserProgress(user_id=user_id, lesson_id=lesson_id)
    doc = progress_obj.model_dump()
    doc['completed_at'] = doc['completed_at'].isoformat()
    await db.progress.insert_one(doc)
    
    return {"success": True, "coins_earned": lesson['coin_reward'], "total_coins": new_coins}

# Quiz routes
@api_router.get("/quizzes", response_model=List[Quiz])
async def get_quizzes(topic: Optional[str] = None):
    query = {"topic": topic} if topic else {}
    quizzes = await db.quizzes.find(query, {"_id": 0}).to_list(100)
    return quizzes

@api_router.post("/quizzes/submit")
async def submit_quiz(input: QuizSubmission):
    quiz = await db.quizzes.find_one({"id": input.quiz_id}, {"_id": 0})
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    user = await db.users.find_one({"id": input.user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    is_correct = input.selected_answer == quiz['correct_answer']
    coins_earned = quiz['coin_reward'] if is_correct else 0
    
    if is_correct:
        # Award coins
        new_coins = user['coins'] + coins_earned
        await db.users.update_one(
            {"id": input.user_id},
            {"$set": {"coins": new_coins}}
        )
        
        # Record progress
        progress_obj = UserProgress(user_id=input.user_id, quiz_id=input.quiz_id)
        doc = progress_obj.model_dump()
        doc['completed_at'] = doc['completed_at'].isoformat()
        await db.progress.insert_one(doc)
        
        return {
            "success": True,
            "correct": True,
            "coins_earned": coins_earned,
            "total_coins": new_coins,
            "correct_answer": quiz['correct_answer']
        }
    else:
        return {
            "success": True,
            "correct": False,
            "coins_earned": 0,
            "total_coins": user['coins'],
            "correct_answer": quiz['correct_answer']
        }

# Progress routes
@api_router.get("/progress/{user_id}")
async def get_user_progress(user_id: str):
    progress = await db.progress.find({"user_id": user_id}, {"_id": 0}).to_list(1000)
    for item in progress:
        if isinstance(item['completed_at'], str):
            item['completed_at'] = datetime.fromisoformat(item['completed_at'])
    return progress


# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()