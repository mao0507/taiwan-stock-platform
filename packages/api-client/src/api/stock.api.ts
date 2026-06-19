import type {
  MarketOverview, SectorHeatmapItem, MarketHistoryItem, MarketHistoryParams,
  StockLatestQuote, StockSearchItem, DailyQuote, QuoteParams,
  Institutional, InstitutionalParams, InstitutionalRankingItem,
  Margin, MarginParams, MarginRankingItem, HighRatioItem,
  ContinuousItem, NewsItem, NewsParams, MopsParams,
  ScreenerFilter, ScreenerResponse, PaginatedResponse, Market,
} from '@taiwan-stock/types'
import { stockApiClient } from '../axios'

export const stockApi = {
  async getMarketOverview(): Promise<MarketOverview> {
    const { data } = await stockApiClient.get<MarketOverview>('/api/market/overview')
    return data
  },

  async getMarketHeatmap(): Promise<{ date: string; sectors: SectorHeatmapItem[] }> {
    const { data } = await stockApiClient.get('/api/market/heatmap')
    return data
  },

  async getMarketHistory(params: MarketHistoryParams): Promise<MarketHistoryItem[]> {
    const { data } = await stockApiClient.get('/api/market/history', { params })
    return data
  },

  async searchStocks(q: string, market: Market = 'ALL', limit = 10): Promise<StockSearchItem[]> {
    const { data } = await stockApiClient.get('/api/stocks/search', { params: { q, market, limit } })
    return data
  },

  async getStockDetail(id: string): Promise<StockLatestQuote> {
    const { data } = await stockApiClient.get(`/api/stocks/${id}`)
    return data
  },

  async getStockQuote(id: string, params: QuoteParams = {}): Promise<DailyQuote[]> {
    const { data } = await stockApiClient.get(`/api/stocks/${id}/quote`, { params })
    return data
  },

  async getStockInstitutional(id: string, params: InstitutionalParams = {}): Promise<Institutional[]> {
    const { data } = await stockApiClient.get(`/api/stocks/${id}/institutional`, { params })
    return data
  },

  async getStockMargin(id: string, params: MarginParams = {}): Promise<Margin[]> {
    const { data } = await stockApiClient.get(`/api/stocks/${id}/margin`, { params })
    return data
  },

  async getStockNews(id: string, params: NewsParams = {}): Promise<PaginatedResponse<NewsItem>> {
    const { data } = await stockApiClient.get(`/api/stocks/${id}/news`, { params })
    return data
  },

  async getInstitutionalRanking(params: {
    date?: string; market?: Market; type?: string; order?: string; limit?: number
  } = {}): Promise<InstitutionalRankingItem[]> {
    const { data } = await stockApiClient.get('/api/institutional/ranking', { params })
    return data
  },

  async getInstitutionalContinuous(params: {
    days?: number; direction?: string; type?: string; market?: Market
  } = {}): Promise<ContinuousItem[]> {
    const { data } = await stockApiClient.get('/api/institutional/continuous', { params })
    return data
  },

  async getMarginRanking(params: {
    date?: string; order?: string; market?: Market; limit?: number
  } = {}): Promise<MarginRankingItem[]> {
    const { data } = await stockApiClient.get('/api/margin/ranking', { params })
    return data
  },

  async getHighRatioStocks(params: {
    threshold?: number; market?: Market; limit?: number
  } = {}): Promise<HighRatioItem[]> {
    const { data } = await stockApiClient.get('/api/margin/high-ratio', { params })
    return data
  },

  async screenStocks(filter: ScreenerFilter): Promise<ScreenerResponse> {
    const { data } = await stockApiClient.post('/api/screener', filter)
    return data
  },

  async getLatestNews(params: NewsParams = {}): Promise<PaginatedResponse<NewsItem>> {
    const { data } = await stockApiClient.get('/api/news/latest', { params })
    return data
  },

  async getMopsAnnouncements(params: MopsParams = {}): Promise<PaginatedResponse<NewsItem>> {
    const { data } = await stockApiClient.get('/api/news/mops', { params })
    return data
  },
}
