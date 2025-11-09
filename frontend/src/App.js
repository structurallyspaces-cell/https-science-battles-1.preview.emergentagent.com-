import { useState, useEffect } from 'react';
import '@/App.css';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Beaker, FlaskConical, Microscope, BookOpen, Trophy, Coins, Sparkles, ChevronRight, Star } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const buildingInfo = {
  laboratory: {
    name: 'Physics Lab',
    icon: Beaker,
    color: 'from-cyan-400 to-blue-500',
    description: 'Master the laws of physics',
    topic: 'Physics'
  },
  chemistry_lab: {
    name: 'Chemistry Lab',
    icon: FlaskConical,
    color: 'from-emerald-400 to-teal-500',
    description: 'Explore atoms and reactions',
    topic: 'Chemistry'
  },
  biology_center: {
    name: 'Biology Center',
    icon: Microscope,
    color: 'from-pink-400 to-rose-500',
    description: 'Discover the secrets of life',
    topic: 'Biology'
  },
  quiz_hall: {
    name: 'Quiz Hall',
    icon: Trophy,
    color: 'from-amber-400 to-orange-500',
    description: 'Test your knowledge',
    topic: 'All'
  }
};

function App() {
  const [user, setUser] = useState(null);
  const [buildings, setBuildings] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [selectedBuilding, setSelectedBuilding] = useState(null);
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [quizAnswer, setQuizAnswer] = useState(null);
  const [showResult, setShowResult] = useState(false);
  const [quizResult, setQuizResult] = useState(null);
  const [showWelcome, setShowWelcome] = useState(true);
  const [userName, setUserName] = useState('');
  const [progress, setProgress] = useState([]);

  useEffect(() => {
    const storedUserId = localStorage.getItem('scienceClashUserId');
    if (storedUserId) {
      loadUser(storedUserId);
      setShowWelcome(false);
    }
  }, []);

  const loadUser = async (userId) => {
    try {
      const userRes = await axios.get(`${API}/users/${userId}`);
      setUser(userRes.data);
      loadBuildings(userId);
      loadProgress(userId);
    } catch (error) {
      console.error('Error loading user:', error);
      localStorage.removeItem('scienceClashUserId');
      setShowWelcome(true);
    }
  };

  const loadBuildings = async (userId) => {
    try {
      const buildingsRes = await axios.get(`${API}/buildings/${userId}`);
      if (buildingsRes.data.length === 0) {
        // Create default buildings
        const defaultBuildings = [
          { building_type: 'laboratory', position: 0 },
          { building_type: 'chemistry_lab', position: 1 },
          { building_type: 'biology_center', position: 2 },
          { building_type: 'quiz_hall', position: 3 }
        ];
        
        const createdBuildings = [];
        for (const building of defaultBuildings) {
          const res = await axios.post(`${API}/buildings`, {
            user_id: userId,
            ...building
          });
          createdBuildings.push(res.data);
        }
        setBuildings(createdBuildings);
      } else {
        setBuildings(buildingsRes.data);
      }
    } catch (error) {
      console.error('Error loading buildings:', error);
    }
  };

  const loadProgress = async (userId) => {
    try {
      const progressRes = await axios.get(`${API}/progress/${userId}`);
      setProgress(progressRes.data);
    } catch (error) {
      console.error('Error loading progress:', error);
    }
  };

  const createUser = async () => {
    if (!userName.trim()) {
      toast.error('Please enter your name');
      return;
    }

    try {
      const res = await axios.post(`${API}/users`, { name: userName });
      setUser(res.data);
      localStorage.setItem('scienceClashUserId', res.data.id);
      setShowWelcome(false);
      loadBuildings(res.data.id);
      toast.success(`Welcome to Science Clash, ${userName}!`);
    } catch (error) {
      console.error('Error creating user:', error);
      toast.error('Failed to create user');
    }
  };

  const openBuilding = async (building) => {
    setSelectedBuilding(building);
    
    if (building.building_type === 'quiz_hall') {
      const quizzesRes = await axios.get(`${API}/quizzes`);
      setQuizzes(quizzesRes.data);
    } else {
      const lessonsRes = await axios.get(`${API}/lessons?building_type=${building.building_type}`);
      setLessons(lessonsRes.data);
    }
  };

  const completeLesson = async (lessonId) => {
    try {
      const res = await axios.post(`${API}/lessons/complete?user_id=${user.id}&lesson_id=${lessonId}`);
      
      if (res.data.already_completed) {
        toast.info('You already completed this lesson!');
      } else {
        toast.success(`Lesson completed! +${res.data.coins_earned} coins`);
        setUser({ ...user, coins: res.data.total_coins });
        loadProgress(user.id);
      }
      
      setSelectedLesson(null);
    } catch (error) {
      console.error('Error completing lesson:', error);
      toast.error('Failed to complete lesson');
    }
  };

  const submitQuiz = async () => {
    if (quizAnswer === null) {
      toast.error('Please select an answer');
      return;
    }

    try {
      const res = await axios.post(`${API}/quizzes/submit`, {
        quiz_id: selectedQuiz.id,
        user_id: user.id,
        selected_answer: quizAnswer
      });
      
      setQuizResult(res.data);
      setShowResult(true);
      
      if (res.data.correct) {
        setUser({ ...user, coins: res.data.total_coins });
        loadProgress(user.id);
      }
    } catch (error) {
      console.error('Error submitting quiz:', error);
      toast.error('Failed to submit quiz');
    }
  };

  const upgradeBuilding = async (buildingId) => {
    try {
      const building = buildings.find(b => b.id === buildingId);
      const upgradeCost = 50 * building.level;
      
      if (user.coins < upgradeCost) {
        toast.error('Not enough coins!');
        return;
      }

      const res = await axios.post(`${API}/buildings/upgrade`, {
        building_id: buildingId,
        user_id: user.id
      });
      
      toast.success(`Building upgraded to level ${res.data.new_level}!`);
      loadBuildings(user.id);
      loadUser(user.id);
      setSelectedBuilding(null);
    } catch (error) {
      console.error('Error upgrading building:', error);
      toast.error(error.response?.data?.detail || 'Failed to upgrade building');
    }
  };

  const closeQuiz = () => {
    setSelectedQuiz(null);
    setQuizAnswer(null);
    setShowResult(false);
    setQuizResult(null);
  };

  const isLessonCompleted = (lessonId) => {
    return progress.some(p => p.lesson_id === lessonId);
  };

  const isQuizCompleted = (quizId) => {
    return progress.some(p => p.quiz_id === quizId);
  };

  if (showWelcome) {
    return (
      <div className="welcome-screen">
        <div className="welcome-content">
          <div className="welcome-header">
            <Sparkles className="welcome-icon" />
            <h1 className="welcome-title">Science Clash</h1>
          </div>
          <p className="welcome-subtitle">Build your science empire through knowledge!</p>
          
          <div className="welcome-card">
            <input
              data-testid="username-input"
              type="text"
              placeholder="Enter your name"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && createUser()}
              className="welcome-input"
            />
            <Button
              data-testid="start-adventure-btn"
              onClick={createUser}
              size="lg"
              className="welcome-button"
            >
              Start Your Adventure
              <ChevronRight className="ml-2" size={20} />
            </Button>
          </div>

          <div className="welcome-features">
            <div className="feature-item">
              <BookOpen size={24} />
              <span>Learn Science</span>
            </div>
            <div className="feature-item">
              <Trophy size={24} />
              <span>Take Quizzes</span>
            </div>
            <div className="feature-item">
              <Star size={24} />
              <span>Upgrade Buildings</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="app-container">
      {/* Header */}
      <div className="app-header">
        <div className="header-left">
          <Sparkles className="header-icon" />
          <h1 className="header-title">Science Clash</h1>
        </div>
        <div className="header-right">
          <div className="user-info">
            <span className="user-name">{user.name}</span>
            <Badge variant="secondary" className="level-badge">
              Level {user.level}
            </Badge>
          </div>
          <div className="coins-display" data-testid="user-coins">
            <Coins className="coin-icon" />
            <span className="coin-amount">{user.coins}</span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="main-content">
        <div className="content-header">
          <h2 className="section-title">Your Science Base</h2>
          <p className="section-subtitle">Click on a building to explore lessons and quizzes</p>
        </div>

        <div className="buildings-grid">
          {buildings.map((building) => {
            const info = buildingInfo[building.building_type];
            const Icon = info.icon;
            return (
              <Card
                key={building.id}
                data-testid={`building-card-${building.building_type}`}
                className="building-card"
                onClick={() => openBuilding(building)}
              >
                <div className={`building-icon-wrapper gradient-${building.building_type}`}>
                  <Icon className="building-icon" size={40} />
                </div>
                <CardHeader>
                  <CardTitle className="building-name">{info.name}</CardTitle>
                  <CardDescription className="building-desc">{info.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="building-stats">
                    <Badge className="level-badge-small">Level {building.level}</Badge>
                    <span className="upgrade-cost">Upgrade: {50 * building.level} coins</span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Building Detail Dialog */}
      <Dialog open={selectedBuilding !== null} onOpenChange={() => setSelectedBuilding(null)}>
        <DialogContent className="building-dialog" data-testid="building-dialog">
          {selectedBuilding && (
            <>
              <DialogHeader>
                <div className="dialog-header-content">
                  <div className={`dialog-icon gradient-${selectedBuilding.building_type}`}>
                    {(() => {
                      const Icon = buildingInfo[selectedBuilding.building_type].icon;
                      return <Icon size={32} />;
                    })()}
                  </div>
                  <div>
                    <DialogTitle className="dialog-title">
                      {buildingInfo[selectedBuilding.building_type].name}
                    </DialogTitle>
                    <DialogDescription>
                      Level {selectedBuilding.level} • {buildingInfo[selectedBuilding.building_type].description}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <Tabs defaultValue="content" className="dialog-tabs">
                <TabsList className="tabs-list">
                  <TabsTrigger value="content" data-testid="content-tab">Content</TabsTrigger>
                  <TabsTrigger value="upgrade" data-testid="upgrade-tab">Upgrade</TabsTrigger>
                </TabsList>

                <TabsContent value="content" className="tabs-content">
                  {selectedBuilding.building_type === 'quiz_hall' ? (
                    <div className="content-list">
                      {quizzes.map((quiz) => (
                        <Card
                          key={quiz.id}
                          data-testid={`quiz-card-${quiz.id}`}
                          className={`content-card ${isQuizCompleted(quiz.id) ? 'completed' : ''}`}
                          onClick={() => setSelectedQuiz(quiz)}
                        >
                          <CardHeader>
                            <div className="content-card-header">
                              <div>
                                <CardTitle className="content-title">{quiz.topic} Quiz</CardTitle>
                                <CardDescription>{quiz.question.substring(0, 50)}...</CardDescription>
                              </div>
                              {isQuizCompleted(quiz.id) && (
                                <Badge variant="success">Completed</Badge>
                              )}
                            </div>
                          </CardHeader>
                          <CardContent>
                            <div className="content-reward">
                              <Coins size={16} />
                              <span>+{quiz.coin_reward} coins</span>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="content-list">
                      {lessons.map((lesson) => (
                        <Card
                          key={lesson.id}
                          data-testid={`lesson-card-${lesson.id}`}
                          className={`content-card ${isLessonCompleted(lesson.id) ? 'completed' : ''}`}
                          onClick={() => setSelectedLesson(lesson)}
                        >
                          <CardHeader>
                            <div className="content-card-header">
                              <div>
                                <CardTitle className="content-title">{lesson.title}</CardTitle>
                                <CardDescription>Level {lesson.level} • {lesson.topic}</CardDescription>
                              </div>
                              {isLessonCompleted(lesson.id) && (
                                <Badge variant="success">Completed</Badge>
                              )}
                            </div>
                          </CardHeader>
                          <CardContent>
                            <div className="content-reward">
                              <Coins size={16} />
                              <span>+{lesson.coin_reward} coins</span>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="upgrade" className="tabs-content">
                  <div className="upgrade-section">
                    <div className="upgrade-info">
                      <h3 className="upgrade-title">Upgrade Building</h3>
                      <p className="upgrade-description">
                        Upgrading increases the building's level and unlocks new content.
                      </p>
                    </div>
                    
                    <div className="upgrade-stats">
                      <div className="stat-item">
                        <span className="stat-label">Current Level</span>
                        <span className="stat-value">{selectedBuilding.level}</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-label">Next Level</span>
                        <span className="stat-value">{selectedBuilding.level + 1}</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-label">Upgrade Cost</span>
                        <span className="stat-value">{50 * selectedBuilding.level} coins</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-label">Your Coins</span>
                        <span className="stat-value">{user.coins} coins</span>
                      </div>
                    </div>

                    <Button
                      data-testid="upgrade-building-btn"
                      onClick={() => upgradeBuilding(selectedBuilding.id)}
                      className="upgrade-button"
                      disabled={user.coins < 50 * selectedBuilding.level}
                    >
                      Upgrade Building
                    </Button>
                  </div>
                </TabsContent>
              </Tabs>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Lesson Dialog */}
      <Dialog open={selectedLesson !== null} onOpenChange={() => setSelectedLesson(null)}>
        <DialogContent className="lesson-dialog" data-testid="lesson-dialog">
          {selectedLesson && (
            <>
              <DialogHeader>
                <DialogTitle className="lesson-title">{selectedLesson.title}</DialogTitle>
                <DialogDescription>Level {selectedLesson.level} • {selectedLesson.topic}</DialogDescription>
              </DialogHeader>
              
              <div className="lesson-content">
                <p>{selectedLesson.content}</p>
              </div>

              <div className="lesson-footer">
                <div className="lesson-reward">
                  <Coins size={20} />
                  <span>Complete to earn {selectedLesson.coin_reward} coins</span>
                </div>
                <Button
                  data-testid="complete-lesson-btn"
                  onClick={() => completeLesson(selectedLesson.id)}
                  className="complete-button"
                >
                  Complete Lesson
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Quiz Dialog */}
      <Dialog open={selectedQuiz !== null} onOpenChange={closeQuiz}>
        <DialogContent className="quiz-dialog" data-testid="quiz-dialog">
          {selectedQuiz && !showResult && (
            <>
              <DialogHeader>
                <DialogTitle className="quiz-title">{selectedQuiz.topic} Quiz</DialogTitle>
                <DialogDescription>Choose the correct answer</DialogDescription>
              </DialogHeader>
              
              <div className="quiz-content">
                <p className="quiz-question">{selectedQuiz.question}</p>
                
                <div className="quiz-options">
                  {selectedQuiz.options.map((option, index) => (
                    <button
                      key={index}
                      data-testid={`quiz-option-${index}`}
                      className={`quiz-option ${quizAnswer === index ? 'selected' : ''}`}
                      onClick={() => setQuizAnswer(index)}
                    >
                      <span className="option-letter">{String.fromCharCode(65 + index)}</span>
                      <span className="option-text">{option}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="quiz-footer">
                <div className="quiz-reward">
                  <Coins size={20} />
                  <span>Correct answer earns {selectedQuiz.coin_reward} coins</span>
                </div>
                <Button
                  data-testid="submit-quiz-btn"
                  onClick={submitQuiz}
                  className="submit-button"
                  disabled={quizAnswer === null}
                >
                  Submit Answer
                </Button>
              </div>
            </>
          )}

          {showResult && quizResult && (
            <>
              <DialogHeader>
                <DialogTitle className={`result-title ${quizResult.correct ? 'correct' : 'incorrect'}`}>
                  {quizResult.correct ? '🎉 Correct!' : '❌ Incorrect'}
                </DialogTitle>
              </DialogHeader>
              
              <div className="result-content">
                {quizResult.correct ? (
                  <p className="result-message">Great job! You earned {quizResult.coins_earned} coins.</p>
                ) : (
                  <p className="result-message">
                    The correct answer was: <strong>{selectedQuiz.options[quizResult.correct_answer]}</strong>
                  </p>
                )}
              </div>

              <Button
                data-testid="close-result-btn"
                onClick={closeQuiz}
                className="close-button"
              >
                Continue
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default App;