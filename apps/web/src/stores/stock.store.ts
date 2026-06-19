import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  getStockDetail, getStockQuote, getStockInstitutional, getStockMargin,
} from '@taiwan-stock/api-client'
import type { Stock, DailyQuote, Institutional, Margin } from '@taiwan-stock/types'

export const useStockStore = defineStore('stock', () => {
  const currentStock = ref<Stock | null>(null)
  const quoteData = ref<DailyQuote[]>([])
  const institutionalData = ref<Institutional[]>([])
  const marginData = ref<Margin[]>([])
  const isLoading = ref(false)
  const error = ref<string | null>(null)

  function reset(): void {
    currentStock.value = null
    quoteData.value = []
    institutionalData.value = []
    marginData.value = []
    error.value = null
  }

  async function fetchStock(id: string): Promise<void> {
    isLoading.value = true
    error.value = null
    try {
      currentStock.value = await getStockDetail(id)
    } catch (e: unknown) {
      const status = (e as { response?: { status?: number } })?.response?.status
      error.value = status === 404 ? `找不到股票代號 ${id}` : '載入股票資料失敗'
      console.warn('[StockStore] fetchStock failed', e)
    } finally {
      isLoading.value = false
    }
  }

  async function fetchQuote(id: string, params: { interval?: string; limit?: number } = {}): Promise<void> {
    try {
      quoteData.value = await getStockQuote(id, { limit: 60, ...params })
    } catch (e) {
      console.warn('[StockStore] fetchQuote failed', e)
    }
  }

  async function fetchInstitutional(id: string, days = 20): Promise<void> {
    try {
      institutionalData.value = await getStockInstitutional(id, { days })
    } catch (e) {
      console.warn('[StockStore] fetchInstitutional failed', e)
    }
  }

  async function fetchMargin(id: string, days = 20): Promise<void> {
    try {
      marginData.value = await getStockMargin(id, { days })
    } catch (e) {
      console.warn('[StockStore] fetchMargin failed', e)
    }
  }

  return {
    currentStock, quoteData, institutionalData, marginData, isLoading, error,
    reset, fetchStock, fetchQuote, fetchInstitutional, fetchMargin,
  }
})
