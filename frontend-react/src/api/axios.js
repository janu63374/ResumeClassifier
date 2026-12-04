
import axios from "axios";

const api = axios.create({
    baseURL: "http://127.0.0.1:8000"
});

// Automatically attach the recruiter's JWT token
api.interceptors.request.use((config) => {
    const token = sessionStorage.getItem("novaAccessToken");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

export default api;
