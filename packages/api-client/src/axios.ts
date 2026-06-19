import axios from 'axios'

const STOCK_API_URL = import.meta.env?.VITE_STOCK_API_URL ?? 'http://localhost:3002'
const AUTH_API_URL = import.meta.env?.VITE_AUTH_API_URL ?? 'http://localhost:3001'

export const stockApiClient = axios.create({
  baseURL: STOCK_API_URL,
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
})

export const authApiClient = axios.create({
  baseURL: AUTH_API_URL,
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
})
