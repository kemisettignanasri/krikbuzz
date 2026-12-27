
import axios from "axios";

// Use Render backend in production and localhost during local development.
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL: API_BASE_URL.replace(/\/+$/, "")
});

// Attach login token to protected requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// Match APIs
export const getMatches = () => {
  return api.get("/matches");
};

export const getMatchScore = (matchId, innings = 1) => {
  return api.get(`/matches/${matchId}/score`, {
    params: { innings }
  });
};

export const getMatchBalls = (matchId, since = 0) => {
  return api.get(`/matches/${matchId}/balls`, {
    params: { since }
  });
};

// Prediction APIs
export const submitPrediction = (matchId, bucket, innings = 1) => {
  return api.post(`/matches/${matchId}/predictions`, {
    innings,
    bucket
  });
};

export const getUserPredictions = (matchId) => {
  return api.get(`/matches/${matchId}/predictions`);
};

// Leaderboard API
export const getLeaderboard = (matchId) => {
  return api.get(`/matches/${matchId}/leaderboard`);
};

// Chat APIs
export const getChatMessages = (matchId) => {
  return api.get(`/matches/${matchId}/chat`);
};

export const sendChatMessage = (matchId, message) => {
  return api.post(`/matches/${matchId}/chat`, {
    text: message
  });
};

export default api;
