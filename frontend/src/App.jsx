
import { useEffect, useState } from "react";
import "./App.css";

import api, {
  getMatchScore,
  getMatchBalls,
  submitPrediction,
  getUserPredictions,
  getChatMessages,
  sendChatMessage
} from "./api/api";

import { connectMatchWebSocket } from "./api/websocket";

const MATCH_ID = "demo";

function App() {
  const [activeTab, setActiveTab] = useState("Live");

  // Scoreboard
  const [score, setScore] = useState({
    runs: 0,
    wickets: 0,
    overs: "0.0",
    runRate: 0,
    legalBalls: 0
  });

  const [commentary, setCommentary] = useState(
    "Waiting for deliveries..."
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Authentication
  const [token, setToken] = useState(
    () => localStorage.getItem("token") || ""
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginMessage, setLoginMessage] = useState("");

  // Predictions
  const [selectedBucket, setSelectedBucket] = useState("");
  const [predictions, setPredictions] = useState([]);
  const [predictionMessage, setPredictionMessage] = useState("");
  const [predictionLoading, setPredictionLoading] = useState(false);

  // Leaderboard
  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState("");

  // Chat
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const [chatNotice, setChatNotice] = useState("");

  // AI Assistant
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiMessages, setAiMessages] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  // =====================================================
  // LIVE SCORE
  // =====================================================

  const fetchMatchData = async () => {
    try {
      const [scoreResponse, ballsResponse] = await Promise.all([
        getMatchScore(MATCH_ID, 1),
        getMatchBalls(MATCH_ID, 0)
      ]);

      const scoreData =
        scoreResponse.data.score || scoreResponse.data;

      const balls = ballsResponse.data.balls || [];

      setScore({
        runs: scoreData.runs ?? 0,
        wickets: scoreData.wickets ?? 0,
        overs: scoreData.overs ?? "0.0",
        runRate: scoreData.runRate ?? 0,
        legalBalls: scoreData.legalBalls ?? 0
      });

      if (balls.length > 0) {
        setCommentary(
          balls[balls.length - 1].commentary ||
          "No commentary available."
        );
      } else {
        setCommentary("Waiting for the first delivery...");
      }

      setError("");
    } catch (err) {
      console.error("Score fetching error:", err);
      setError("Unable to load live match data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatchData();

    const interval = setInterval(fetchMatchData, 5000);

    return () => clearInterval(interval);
  }, []);

  // =====================================================
  // WEBSOCKET
  // =====================================================

  
useEffect(() => {
    const socket = connectMatchWebSocket((event) => {
        try {
            const data = JSON.parse(event.data);

            console.log("WebSocket update received:", data);

            // Handle new and replayed ball deliveries.
           // Handle new and replayed ball deliveries.
if (data.type === "ball" && data.ball) {
    setCommentary(
        data.ball.commentary ||
        "Generating AI commentary..."
    );

    fetchMatchData();
}

// Handle asynchronous AI commentary updates.
if (data.type === "commentary") {
    setCommentary(
        data.commentary ||
        "No commentary available."
    );
}

            // Handle new chat messages.
            if (data.type === "NEW_CHAT" && data.message) {
                setChatMessages((previous) => {
                    const exists = previous.some(
                        (message) =>
                            message._id === data.message._id
                    );

                    if (exists) return previous;

                    return [...previous, data.message].slice(-100);
                });
            }

        } catch (error) {
            console.error(
                "WebSocket message handling error:",
                error
            );
        }
    });

    return () => socket.close();
}, []);


  // =====================================================
  // LOGIN
  // =====================================================

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoginMessage("");

    try {
      const response = await api.post("/auth/login", {
        email,
        password
      });

      const receivedToken = response.data.token;

      localStorage.setItem("token", receivedToken);
      setToken(receivedToken);

      setPassword("");
      setLoginMessage("Login successful!");
      setActiveTab("Predictions");
    } catch (err) {
      setLoginMessage(
        err.response?.data?.message ||
        "Login failed. Check your credentials."
      );
    }
  };

  // =====================================================
  // LOGOUT
  // =====================================================

  const handleLogout = () => {
    localStorage.removeItem("token");

    setToken("");
    setPredictions([]);
    setSelectedBucket("");
    setLoginMessage("Logged out successfully.");
    setActiveTab("Live");
  };

  // =====================================================
  // PREDICTIONS
  // =====================================================

  const fetchPredictions = async () => {
    if (!token) return;

    try {
      const response = await getUserPredictions(MATCH_ID);
      setPredictions(response.data.predictions || []);
    } catch (err) {
      console.error("Prediction fetching error:", err);

      setPredictionMessage(
        err.response?.data?.message ||
        "Unable to load predictions."
      );
    }
  };

  useEffect(() => {
    if (token && activeTab === "Predictions") {
      fetchPredictions();
    }
  }, [token, activeTab]);

  const handlePrediction = async () => {
    if (!token) {
      setPredictionMessage("Please log in before submitting.");
      return;
    }

    if (!selectedBucket) {
      setPredictionMessage("Please select a prediction bucket.");
      return;
    }

    setPredictionLoading(true);
    setPredictionMessage("");

    try {
      const response = await submitPrediction(
        MATCH_ID,
        selectedBucket,
        1
      );

      setPredictionMessage(response.data.message);
      setSelectedBucket("");

      await fetchPredictions();
    } catch (err) {
      setPredictionMessage(
        err.response?.data?.message ||
        "Unable to submit prediction."
      );
    } finally {
      setPredictionLoading(false);
    }
  };

  // =====================================================
  // LEADERBOARD
  // =====================================================

  const fetchLeaderboard = async () => {
    setLeaderboardLoading(true);
    setLeaderboardError("");

    try {
      const response = await api.get(
        `/matches/${MATCH_ID}/leaderboard`
      );

      setLeaderboard(response.data.leaderboard || []);
    } catch (err) {
      console.error("Leaderboard error:", err);

      setLeaderboardError(
        err.response?.data?.message ||
        "Unable to load leaderboard."
      );
    } finally {
      setLeaderboardLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab !== "Leaderboard") return;

    fetchLeaderboard();

    const interval = setInterval(fetchLeaderboard, 5000);

    return () => clearInterval(interval);
  }, [activeTab]);

  // =====================================================
  // FETCH CHAT HISTORY
  // =====================================================

  const fetchChatMessages = async () => {
    setChatLoading(true);
    setChatError("");

    try {
      const response = await getChatMessages(MATCH_ID);

      setChatMessages(response.data.messages || []);
    } catch (err) {
      console.error("Chat fetching error:", err);

      setChatError(
        err.response?.data?.message ||
        "Unable to load chat messages."
      );
    } finally {
      setChatLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "Chat") {
      fetchChatMessages();
    }
  }, [activeTab]);

  // =====================================================
  // SEND CHAT MESSAGE
  // =====================================================

  const handleSendChat = async (event) => {
    event.preventDefault();

    if (!token) {
      setChatError("Please log in to send a chat message.");
      return;
    }

    const messageText = chatInput.trim();

    if (!messageText) {
      setChatError("Please enter a message.");
      return;
    }

    if (messageText.length > 500) {
      setChatError("Message cannot exceed 500 characters.");
      return;
    }

    setChatSending(true);
    setChatError("");
    setChatNotice("");

    try {
      const response = await sendChatMessage(
        MATCH_ID,
        messageText
      );

      if (response.data.chat?.isBlocked) {
        setChatNotice(
          response.data.message || "Message blocked by moderation."
        );
      } else if (response.data.chat) {
        const newMessage = response.data.chat;

        setChatMessages((previous) => {
          const exists = previous.some(
            (message) => message._id === newMessage._id
          );

          if (exists) return previous;

          return [...previous, newMessage].slice(-100);
        });

        setChatInput("");
        setChatNotice("Message sent successfully!");
      }
    } catch (err) {
      setChatError(
        err.response?.data?.message ||
        "Unable to send your message."
      );
    } finally {
      setChatSending(false);
    }
  };

  // =====================================================
  // AI ASSISTANT
  // =====================================================

  const handleAskAI = async (event) => {
    event.preventDefault();

    const question = aiQuestion.trim();

    if (!question) {
      setAiError("Please enter a question.");
      return;
    }

    setAiLoading(true);
    setAiError("");

    // Display the user's question immediately
    setAiMessages((previous) => [
      ...previous,
      {
        role: "user",
        text: question
      }
    ]);

    setAiQuestion("");

    try {
      const response = await api.post(
        `/matches/${MATCH_ID}/ask`,
        {
          question,
          innings: 1
        }
      );

      const answer =
        response.data.answer ||
        response.data.message ||
        "The AI assistant could not generate an answer.";

      // Display the AI answer
      setAiMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: answer
        }
      ]);

    } catch (err) {
      console.error("AI assistant error:", err);

      setAiError(
        err.response?.data?.message ||
        "Unable to get an AI answer. Please try again."
      );
    } finally {
      setAiLoading(false);
    }
  };

  // Suggested questions
  const suggestedQuestions = [
    "What is India's current score?",
    "How many runs did India score in the last over?",
    "Summarize India's performance so far.",
    "What is the current run rate?"
  ];

  // =====================================================
  // PREDICTION STATUS
  // =====================================================

  const currentOver = Math.floor(score.legalBalls / 6) + 1;
  const predictionLocked = score.legalBalls % 6 !== 0;

  const alreadyPredicted = predictions.some(
    (prediction) =>
      Number(prediction.innings) === 1 &&
      Number(prediction.overNumber) === currentOver
  );

  // =====================================================
  // UI
  // =====================================================

  return (
    <div className="app">

      {/* Navigation */}
      <header className="navbar">
        <h1>🏏 Krikbuzz <span>LIVE</span></h1>

        <nav>
          {[
            "Live",
            "Predictions",
            "Leaderboard",
            "Chat",
            "AI Assistant"
          ].map((tab) => (
            <button
              key={tab}
              className={activeTab === tab ? "active" : ""}
              onClick={() => {
                setActiveTab(tab);
                setPredictionMessage("");
                setChatError("");
                setChatNotice("");
                setAiError("");
              }}
            >
              {tab}
            </button>
          ))}
        </nav>

        <button
          className="login-btn"
          onClick={() => setActiveTab("Login")}
        >
          {token ? "Account" : "Login"}
        </button>
      </header>

      <main>

        {/* LIVE MATCH */}
        {activeTab === "Live" && (
          <>
            <section className="hero">
              <p className="live-label">● LIVE MATCH CENTRE</p>
              <h2>Experience Cricket Like Never Before</h2>
              <p>
                Live scores, smart predictions and AI-powered cricket insights.
              </p>
            </section>

            <section className="match-card">
              <div className="match-heading">
                <span>INTERNATIONAL T20</span>
                <span className="live-badge">● LIVE</span>
              </div>

              <p className="teams">
                🇮🇳 INDIA <span>VS</span> 🇦🇺 AUSTRALIA
              </p>

              {loading ? (
                <p>Loading live score...</p>
              ) : error ? (
                <p>{error}</p>
              ) : (
                <>
                  <div className="score">
                    <h2>{score.runs}/{score.wickets}</h2>
                    <p>Overs: {score.overs} / 20</p>
                  </div>

                  <p className="run-rate">
                    Current Run Rate: {Number(score.runRate).toFixed(2)}
                  </p>
                </>
              )}

              <div className="commentary">
                <h3>Latest Commentary</h3>
                <p>{commentary}</p>
              </div>
            </section>

            <section className="feature-grid">
              <div className="feature-card">
                <h3>Predictions</h3>
                <p>Predict the next over's runs and earn points.</p>
              </div>

              <div className="feature-card">
                <h3>Leaderboard</h3>
                <p>Compete with other cricket fans.</p>
              </div>

              <div className="feature-card">
                <h3>Fan Chat</h3>
                <p>Discuss every exciting moment live.</p>
              </div>

              <div className="feature-card">
                <h3>AI Assistant</h3>
                <p>Ask questions and get intelligent cricket insights.</p>
              </div>
            </section>
          </>
        )}

        {/* LOGIN */}
        {activeTab === "Login" && (
          <section className="match-card">
            <h2>Fan Login</h2>

            {token ? (
              <>
                <p>You are logged in.</p>
                <button className="login-btn" onClick={handleLogout}>
                  Logout
                </button>
              </>
            ) : (
              <form onSubmit={handleLogin}>
                <p>Email</p>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Enter your email"
                  required
                />

                <p>Password</p>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  required
                />

                <button type="submit" className="login-btn">
                  Login
                </button>
              </form>
            )}

            {loginMessage && <p>{loginMessage}</p>}
          </section>
        )}

        {/* PREDICTIONS */}
        {activeTab === "Predictions" && (
          <section className="match-card">
            <h2>Predict the Next Over</h2>

            <p className="run-rate">
              India vs Australia | Innings 1
            </p>

            <h3>Over {currentOver}</h3>

            {!token ? (
              <p>Please log in to submit your prediction.</p>
            ) : (
              <>
                {predictionLocked && (
                  <p>
                    This over has already started.
                    Predictions are locked until the next over begins.
                  </p>
                )}

                {!predictionLocked && alreadyPredicted && (
                  <p>
                    You have already submitted a prediction for this over.
                  </p>
                )}

                <div className="prediction-options">
                  {["0-5", "6-10", "11+"].map((bucket) => (
                    <button
                      key={bucket}
                      type="button"
                      className={
                        selectedBucket === bucket ? "active" : ""
                      }
                      disabled={predictionLocked || alreadyPredicted}
                      onClick={() => setSelectedBucket(bucket)}
                    >
                      {bucket}
                    </button>
                  ))}
                </div>

                <button
                  className="login-btn"
                  onClick={handlePrediction}
                  disabled={
                    predictionLoading ||
                    predictionLocked ||
                    alreadyPredicted ||
                    !selectedBucket
                  }
                >
                  {predictionLoading
                    ? "Submitting..."
                    : "Submit Prediction"}
                </button>
              </>
            )}

            {predictionMessage && <p>{predictionMessage}</p>}

            <div className="commentary">
              <h3>My Previous Predictions</h3>

              {predictions.length === 0 ? (
                <p>No predictions submitted yet.</p>
              ) : (
                predictions.map((prediction) => (
                  <p key={prediction._id}>
                    Innings {prediction.innings},
                    Over {prediction.overNumber}: {prediction.bucket}
                    {" — "}
                    {prediction.points} points
                  </p>
                ))
              )}
            </div>
          </section>
        )}

        {/* LEADERBOARD */}
        {activeTab === "Leaderboard" && (
          <section className="match-card">
            <h2>🏆 Match Leaderboard</h2>

            <p className="run-rate">
              India vs Australia | Fan Rankings
            </p>

            {leaderboardLoading && leaderboard.length === 0 ? (
              <p>Loading leaderboard...</p>
            ) : leaderboardError ? (
              <p>{leaderboardError}</p>
            ) : leaderboard.length === 0 ? (
              <div className="commentary">
                <h3>No Rankings Yet</h3>
                <p>Fans will appear here after earning prediction points.</p>
              </div>
            ) : (
              <div className="leaderboard-container">
                <table className="leaderboard-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Fan Name</th>
                      <th>Total Predictions</th>
                      <th>Total Points</th>
                    </tr>
                  </thead>

                  <tbody>
                    {leaderboard.map((player, index) => (
                      <tr key={player.userId || index}>
                        <td>
                          {index === 0 ? "🥇 1" :
                            index === 1 ? "🥈 2" :
                              index === 2 ? "🥉 3" :
                                index + 1}
                        </td>
                        <td>{player.name || "Fan"}</td>
                        <td>{player.totalPredictions ?? 0}</td>
                        <td>
                          <strong>{player.totalPoints ?? 0}</strong>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <button
              className="login-btn"
              onClick={fetchLeaderboard}
              disabled={leaderboardLoading}
            >
              {leaderboardLoading ? "Refreshing..." : "Refresh Leaderboard"}
            </button>
          </section>
        )}

        {/* FAN CHAT */}
        {activeTab === "Chat" && (
          <section className="match-card chat-card">
            <h2>💬 Live Fan Chat</h2>

            <p className="run-rate">
              India vs Australia | Discuss the match live
            </p>

            <div className="chat-messages">
              {chatLoading ? (
                <p>Loading chat messages...</p>
              ) : chatMessages.length === 0 ? (
                <p className="chat-empty">
                  No messages yet. Start the conversation!
                </p>
              ) : (
                chatMessages.map((message) => (
                  <div
                    className="chat-message"
                    key={message._id}
                  >
                    <div className="chat-message-header">
                      <strong>{message.username || "Fan"}</strong>
                      <span>
                        {message.createdAt
                          ? new Date(message.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit"
                            })
                          : ""}
                      </span>
                    </div>

                    <p>{message.text}</p>
                  </div>
                ))
              )}
            </div>

            {chatError && (
              <p className="chat-error">{chatError}</p>
            )}

            {chatNotice && (
              <p className="chat-notice">{chatNotice}</p>
            )}

            {token ? (
              <form
                className="chat-form"
                onSubmit={handleSendChat}
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(event) => setChatInput(event.target.value)}
                  placeholder="Write your message..."
                  maxLength={500}
                  disabled={chatSending}
                />

                <button
                  type="submit"
                  className="login-btn"
                  disabled={chatSending || !chatInput.trim()}
                >
                  {chatSending ? "Sending..." : "Send"}
                </button>
              </form>
            ) : (
              <p>Please log in to participate in the chat.</p>
            )}

            <p className="chat-character-count">
              {chatInput.length}/500 characters
            </p>
          </section>
        )}

        {/* AI ASSISTANT */}
        {activeTab === "AI Assistant" && (
          <section className="match-card ai-card">
            <h2>🤖 AI Cricket Assistant</h2>

            <p className="run-rate">
              Ask questions about the India vs Australia match and get AI-powered insights.
            </p>

            <div className="ai-suggestions">
              <h3>Try asking</h3>

              {suggestedQuestions.map((question) => (
                <button
                  type="button"
                  key={question}
                  className="ai-suggestion-btn"
                  onClick={() => {
                    setAiQuestion(question);
                    setAiError("");
                  }}
                  disabled={aiLoading}
                >
                  {question}
                </button>
              ))}
            </div>

            <div className="ai-conversation">
              {aiMessages.length === 0 ? (
                <p className="ai-empty">
                  Your conversation will appear here. Ask your first cricket question!
                </p>
              ) : (
                aiMessages.map((message, index) => (
                  <div
                    className={`ai-message ${
                      message.role === "user"
                        ? "ai-user-message"
                        : "ai-answer-message"
                    }`}
                    key={`${message.role}-${index}`}
                  >
                    <strong>
                      {message.role === "user" ? "You" : "Krikbuzz AI"}
                    </strong>

                    <p>{message.text}</p>
                  </div>
                ))
              )}

              {aiLoading && (
                <div className="ai-message ai-answer-message">
                  <strong>Krikbuzz AI</strong>
                  <p>Thinking about the match...</p>
                </div>
              )}
            </div>

            {aiError && (
              <p className="chat-error">{aiError}</p>
            )}

            <form className="ai-form" onSubmit={handleAskAI}>
              <input
                type="text"
                value={aiQuestion}
                onChange={(event) => setAiQuestion(event.target.value)}
                placeholder="Ask anything about the match..."
                maxLength={500}
                disabled={aiLoading}
              />

              <button
                type="submit"
                className="login-btn"
                disabled={aiLoading || !aiQuestion.trim()}
              >
                {aiLoading ? "Asking..." : "Ask AI"}
              </button>
            </form>
          </section>
        )}

      </main>

      <footer>
        © 2026 Krikbuzz Live
      </footer>

    </div>
  );
}

export default App;
