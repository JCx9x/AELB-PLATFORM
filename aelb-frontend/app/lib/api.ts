/**
 * The endpoint paths below include the /api prefix. Accept both a host-only
 * base URL and legacy values that already end in /api without duplicating it.
 */
export function normalizeBaseUrl(baseUrl: string): string {
  const withoutTrailingSlashes = baseUrl.replace(/\/+$/, '')
  return withoutTrailingSlashes.endsWith('/api')
    ? withoutTrailingSlashes.slice(0, -'/api'.length)
    : withoutTrailingSlashes
}

const BASE_URL = normalizeBaseUrl(
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080'
)

export interface Paged<T> {
  items: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

// ── Types ─────────────────────────────────────────────────────────────────────

export interface AuthResponse {
  userId:    string
  email:     string
  role:      string
  firstName: string
  lastName:  string
}

export interface ApiError {
  status: number
  title?: string
  detail: string
  code?: string
  correlationId?: string
}

export interface RegisterData {
  email:       string
  password:    string
  firstName:   string
  lastName:    string
  dni:         string
  phone:       string
  city:        string
  province:    string | null
  nationality: string
  birthDate:   string
}

export interface UserProfile {
  id:          string
  email:       string
  firstName:   string
  lastName:    string
  dni:         string
  phone:       string | null
  city:        string | null
  province:    string | null
  nationality: string | null
  birthDate:   string | null
  role:        string
  blocked:     boolean
  emailVerified: boolean
  recoveryEmail: string | null
  recoveryEmailVerified: boolean
  teamId:      string | null
  createdAt:   string
}

// Autoedición de perfil — no incluye birthDate: el usuario no puede
// modificar su fecha de nacimiento, solo GESTOR/ADMIN (ver ManagementUpdateUserData).
export interface UpdateProfileData {
  firstName: string
  lastName:  string
  phone?:    string | null
}

export interface ManagementUpdateUserData {
  firstName: string
  lastName:  string
  phone?:    string | null
  birthDate: string
}

export interface Category {
  id:          string
  name:        string
  gender:      'MALE' | 'FEMALE' | 'OPEN'
  armSide:     'RIGHT' | 'LEFT' | 'BOTH'
  weightLimit: number | null
  ageGroup:    string | null
  ageCategory: CompetitionAgeCategoryId | null
  shift:       'MORNING' | 'AFTERNOON'
}

export type CompetitionAgeCategoryId =
  | 'PREBENJAMIN' | 'BENJAMIN' | 'ALEVIN' | 'INFANTIL' | 'CADETE_MASCULINO' | 'CADETE_FEMENINO'
  | 'SUB_JUNIOR' | 'JUNIOR' | 'YOUTH' | 'AMATEUR' | 'SENIOR' | 'MASTER'
  | 'GRAND_MASTER' | 'SENIOR_GRAND_MASTER' | 'SUPER_SENIOR_GRAND_MASTER' | 'ADAPTADA'

export interface CompetitionAgeCategory {
  id: CompetitionAgeCategoryId
  displayName: string
  denomination: string | null
  minimumAge: number | null
  maximumAge: number | null
  shift: 'MORNING' | 'AFTERNOON'
  requiredGender: 'MALE' | 'FEMALE' | null
  openWeight: boolean
}

export interface CategoryData {
  gender:      string
  armSide:     string
  weightLimit: number | null
  ageGroup:    string | null
  ageCategory: CompetitionAgeCategoryId | null
  shift:       'MORNING' | 'AFTERNOON'
}

export interface Championship {
  id:                   string
  name:                 string
  location:             string
  eventDate:            string
  registrationDeadline: string
  price:                number
  visible:              boolean
  imageUrl:             string | null  // presigned GET URL for display
  imageKey:             string | null  // raw S3 key — use in update payloads to keep existing image
  description:          string | null
  requiresCurrentQuota: boolean
  categoryIds:          string[]
  createdBy:            string
  createdAt:            string
  updatedAt:            string
}

export interface ChampionshipAgeCategoryPrice {
  ageCategory: CompetitionAgeCategoryId
  pricePerArm: number
  combinationPrice: number
}

export async function getChampionshipCategoryPrices(championshipId: string): Promise<ChampionshipAgeCategoryPrice[]> {
  const response = await fetchWithAuth(`/api/championships/${championshipId}/category-prices`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function saveChampionshipCategoryPrices(championshipId: string, prices: ChampionshipAgeCategoryPrice[]): Promise<ChampionshipAgeCategoryPrice[]> {
  const response = await fetchWithAuth(`/api/championships/${championshipId}/category-prices`, {
    method: 'PUT', body: JSON.stringify({ prices }),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export interface ChampionshipData {
  name:                 string
  location:             string
  eventDate:            string
  registrationDeadline: string
  price:                number
  imageKey:             string | null  // S3 object key from presigned upload
  description:          string | null
  requiresCurrentQuota: boolean
  visible:              boolean
  categoryIds:          string[]
}

// ── Internal helpers ──────────────────────────────────────────────────────────

async function parseError(response: Response): Promise<ApiError> {
  try {
    const body = await response.json()
    return {
      status: response.status,
      title:  body.title,
      detail: body.detail ?? body.message ?? 'Error desconocido',
      code:   body.code,
      correlationId: body.correlationId ?? response.headers.get('X-Correlation-ID') ?? undefined,
    }
  } catch {
    return { status: response.status, detail: 'Error de red', correlationId: response.headers.get('X-Correlation-ID') ?? undefined }
  }
}

// ── Public API functions ──────────────────────────────────────────────────────

// ── Storage / presigned uploads ───────────────────────────────────────────────

export async function requestUploadUrl(
  folder: string,
  contentType: string,
  contentLength: number
): Promise<{ uploadUrl: string; key: string }> {
  const response = await fetchWithAuth(
    `/api/storage/presign/upload?folder=${encodeURIComponent(folder)}&contentType=${encodeURIComponent(contentType)}&contentLength=${contentLength}`,
    { method: 'POST' }
  )
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function uploadToS3(uploadUrl: string, file: File): Promise<void> {
  const response = await fetch(uploadUrl, {
    method:  'PUT',
    headers: { 'Content-Type': file.type },
    body:    file,
  })
  if (!response.ok) {
    throw { status: response.status, detail: 'Error al subir la imagen al almacenamiento' }
  }
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  const csrfHeaders = await getCsrfHeaders()
  const response = await fetch(`${BASE_URL}/api/auth/login`, {
    method:  'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...csrfHeaders },
    body:    JSON.stringify({ email, password }),
  })

  if (!response.ok) {
    throw await parseError(response)
  }

  return response.json()
}

/** {@code useRecoveryEmail}: `email` es el correo secundario de recuperación (el enlace se envía ahí). */
export async function forgotPassword(email: string, useRecoveryEmail = false): Promise<{ message: string }> {
  const headers = await getCsrfHeaders()
  const response = await fetch(`${BASE_URL}/api/auth/password/forgot`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ email, useRecoveryEmail }) })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const headers = await getCsrfHeaders()
  const response = await fetch(`${BASE_URL}/api/auth/password/reset`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ token, password }) })
  if (!response.ok) throw await parseError(response)
}

export async function verifyEmail(token: string): Promise<void> {
  const headers = await getCsrfHeaders()
  const response = await fetch(`${BASE_URL}/api/auth/email/verify`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ token }) })
  if (!response.ok) throw await parseError(response)
}

export async function verifyRecoveryEmail(token: string): Promise<void> {
  const headers = await getCsrfHeaders()
  const response = await fetch(`${BASE_URL}/api/auth/recovery-email/verify`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ token }) })
  if (!response.ok) throw await parseError(response)
}

/** Añade/cambia (y envía el correo de verificación) o, con null, quita el correo de recuperación. */
export async function updateRecoveryEmail(userId: string, recoveryEmail: string | null): Promise<UserProfile> {
  const response = await fetchWithAuth(`/api/users/${userId}/recovery-email`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recoveryEmail }),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function resendVerification(): Promise<{ message: string }> {
  const response = await fetchWithAuth('/api/auth/email/resend-verification', { method: 'POST' })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

/** Para un usuario que aún no puede iniciar sesión: identifica la cuenta por email en vez
 * de por sesión. Mismo endpoint que {@link resendVerification}, sin cookie de sesión. */
export async function resendVerificationByEmail(email: string): Promise<{ message: string }> {
  const headers = await getCsrfHeaders()
  const response = await fetch(`${BASE_URL}/api/auth/email/resend-verification`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ email }) })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function registerUser(data: RegisterData): Promise<{ id: string }> {
  const csrfHeaders = await getCsrfHeaders()
  const response = await fetch(`${BASE_URL}/api/users`, {
    method:  'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...csrfHeaders },
    body:    JSON.stringify(data),
  })

  if (!response.ok) {
    throw await parseError(response)
  }

  // 201 Created — no body, ID viene en el header Location: /api/users/{id}
  const location = response.headers.get('Location') ?? ''
  const id = location.split('/').pop() ?? ''
  return { id }
}

export async function getUserProfile(userId: string): Promise<UserProfile> {
  const response = await fetchWithAuth(`/api/users/${userId}`)

  if (!response.ok) {
    throw await parseError(response)
  }

  return response.json()
}

export async function updateUserProfile(
  userId: string,
  data: UpdateProfileData
): Promise<UserProfile> {
  const response = await fetchWithAuth(`/api/users/${userId}`, {
    method: 'PUT',
    body:   JSON.stringify(data),
  })

  if (!response.ok) {
    throw await parseError(response)
  }

  return response.json()
}

export async function getCategories(page = 0, size = 100): Promise<Paged<Category>> {
  const response = await fetch(`${BASE_URL}/api/categories?page=${page}&size=${size}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function createCategory(data: CategoryData): Promise<Category> {
  const response = await fetchWithAuth('/api/categories', {
    method: 'POST',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function updateCategory(id: string, data: CategoryData): Promise<Category> {
  const response = await fetchWithAuth(`/api/categories/${id}`, {
    method: 'PUT',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function deleteCategory(id: string): Promise<void> {
  const response = await fetchWithAuth(`/api/categories/${id}`, { method: 'DELETE' })
  if (!response.ok) throw await parseError(response)
}

export interface NewsItem {
  id:          string
  title:       string
  slug:        string
  content:     string
  hasImage:    boolean
  imageType:   string | null
  imageUrl:    string | null  // presigned S3 GET URL; null for legacy images (use newsImageUrl())
  published:   boolean
  publishedAt: string | null
  authorId:    string
  createdAt:   string
  updatedAt:   string
}

export interface NewsData {
  title:       string
  content:     string
  imageKey:    string | null  // S3 object key from presigned upload
  removeImage: boolean
  published:   boolean
}

export async function getNews(page = 0, size = 25, query?: string): Promise<Paged<NewsItem>> {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  if (query?.trim()) params.set('q', query.trim())
  const response = await fetch(`${BASE_URL}/api/news?${params}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function getAllNews(page = 0, size = 25): Promise<Paged<NewsItem>> {
  const response = await fetchWithAuth(`/api/news/all?page=${page}&size=${size}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function getNewsItem(id: string): Promise<NewsItem> {
  const response = await fetch(`${BASE_URL}/api/news/${id}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export function newsImageUrl(id: string): string {
  return `${BASE_URL}/api/news/${id}/image`
}

export async function createNews(data: Omit<NewsData, 'removeImage'>): Promise<NewsItem> {
  const response = await fetchWithAuth('/api/news', {
    method: 'POST',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function updateNews(id: string, data: NewsData): Promise<NewsItem> {
  const response = await fetchWithAuth(`/api/news/${id}`, {
    method: 'PUT',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function deleteNews(id: string): Promise<void> {
  const response = await fetchWithAuth(`/api/news/${id}`, { method: 'DELETE' })
  if (!response.ok) throw await parseError(response)
}

export async function getChampionships(page = 0, size = 25): Promise<Paged<Championship>> {
  const response = await fetch(`${BASE_URL}/api/championships?page=${page}&size=${size}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function getAllChampionships(page = 0, size = 25): Promise<Paged<Championship>> {
  const response = await fetchWithAuth(`/api/championships/all?page=${page}&size=${size}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function getChampionship(id: string): Promise<Championship> {
  const response = await fetch(`${BASE_URL}/api/championships/${id}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function createChampionship(data: ChampionshipData): Promise<Championship> {
  const response = await fetchWithAuth('/api/championships', {
    method: 'POST',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function updateChampionship(id: string, data: ChampionshipData): Promise<Championship> {
  const response = await fetchWithAuth(`/api/championships/${id}`, {
    method: 'PUT',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function deleteChampionship(id: string): Promise<void> {
  const response = await fetchWithAuth(`/api/championships/${id}`, { method: 'DELETE' })
  if (!response.ok) throw await parseError(response)
}

export interface ResultItem {
  id:              string
  title:           string
  description:     string | null
  pdfOriginalSize: number
  pdfFileName:     string | null
  published:       boolean
  publishedAt:     string | null
  authorId:        string
  createdAt:       string
  updatedAt:       string
}

export interface ResultData {
  title:       string
  description: string | null
  pdfBase64:   string | null
  pdfFileName: string | null
  published:   boolean
}

export function resultPdfUrl(id: string): string {
  return `${BASE_URL}/api/results/${id}/pdf`
}

export async function getResults(page = 0, size = 25): Promise<Paged<ResultItem>> {
  const response = await fetch(`${BASE_URL}/api/results?page=${page}&size=${size}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function getAllResults(page = 0, size = 25): Promise<Paged<ResultItem>> {
  const response = await fetchWithAuth(`/api/results/all?page=${page}&size=${size}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function createResult(data: ResultData): Promise<ResultItem> {
  const response = await fetchWithAuth('/api/results', {
    method: 'POST',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function updateResult(id: string, data: ResultData): Promise<ResultItem> {
  const response = await fetchWithAuth(`/api/results/${id}`, {
    method: 'PUT',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function deleteResult(id: string): Promise<void> {
  const response = await fetchWithAuth(`/api/results/${id}`, { method: 'DELETE' })
  if (!response.ok) throw await parseError(response)
}

export interface RegistrationItem {
  id:                   string
  championshipId:       string
  championshipName:     string
  championshipLocation: string
  eventDate:            string
  categoryId:           string
  categoryName:         string
  categoryShift:        'MORNING' | 'AFTERNOON'
  categoryArmSide:      'RIGHT' | 'LEFT' | 'BOTH'
  amount:               number
  paymentStatus:        'PENDING' | 'PAID' | 'CANCELLED'
  createdAt:            string
}

export async function getUserRegistrations(userId: string, page = 0, size = 25): Promise<Paged<RegistrationItem>> {
  const response = await fetchWithAuth(`/api/users/${userId}/registrations?page=${page}&size=${size}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function registerForChampionship(
  championshipId: string,
  categoryId: string
): Promise<RegistrationItem> {
  const response = await fetchWithAuth(`/api/championships/${championshipId}/registrations`, {
    method: 'POST',
    body:   JSON.stringify({ categoryId }),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function createStripeRegistrationCheckout(registrationId: string): Promise<{ sessionId: string; checkoutUrl: string }> {
  const response = await fetchWithAuth(`/api/registrations/${registrationId}/checkout`, { method: 'POST' })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export interface ChampionshipRegistrationPaymentPreview {
  total: number
  currency: string
  categoryIds: string[]
  items: Array<{ categoryId: string; name: string; armSide: Category['armSide']; weightLimit: number | null }>
}

export async function previewChampionshipRegistrationPayment(championshipId: string, categoryIds: string[]): Promise<ChampionshipRegistrationPaymentPreview> {
  const response = await fetchWithAuth(`/api/championships/${championshipId}/registration-payment/preview`, { method: 'POST', body: JSON.stringify({ categoryIds }) })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function createChampionshipRegistrationCheckout(championshipId: string, categoryIds: string[]): Promise<{ sessionId: string; checkoutUrl: string }> {
  const response = await fetchWithAuth(`/api/championships/${championshipId}/registration-payment/checkout`, { method: 'POST', body: JSON.stringify({ categoryIds }) })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export interface AdminRegistrationItem {
  id:              string
  userId:          string
  userFirstName:   string
  userLastName:    string
  userEmail:       string
  userDni:         string
  categoryId:      string
  categoryName:    string
  categoryShift:   'MORNING' | 'AFTERNOON'
  categoryArmSide: 'RIGHT' | 'LEFT' | 'BOTH'
  amount:          number
  paymentStatus:   'PENDING' | 'PAID' | 'CANCELLED'
  notes:           string | null
  createdAt:       string
}

export async function getChampionshipRegistrations(championshipId: string, page = 0, size = 25): Promise<Paged<AdminRegistrationItem>> {
  const response = await fetchWithAuth(`/api/championships/${championshipId}/registrations?page=${page}&size=${size}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function downloadChampionshipRegistrationsPdf(championshipId: string): Promise<void> {
  const response = await fetchWithAuth(`/api/championships/${championshipId}/registrations/pdf`)
  if (!response.ok) throw await parseError(response)
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = 'inscritos-campeonato.pdf'
  link.click()
  URL.revokeObjectURL(url)
}

export async function updatePaymentStatus(
  registrationId: string,
  status: 'PENDING' | 'PAID'
): Promise<void> {
  const response = await fetchWithAuth(`/api/registrations/${registrationId}/payment`, {
    method: 'PUT',
    body:   JSON.stringify({ status }),
  })
  if (!response.ok) throw await parseError(response)
}

export async function changeRegistrationCategory(
  registrationId: string,
  categoryId: string
): Promise<void> {
  const response = await fetchWithAuth(`/api/registrations/${registrationId}/category`, {
    method: 'PUT',
    body:   JSON.stringify({ categoryId }),
  })
  if (!response.ok) throw await parseError(response)
}

export interface UserListResponse {
  users:      UserProfile[]
  total:      number
  page:       number
  totalPages: number
}

export async function adminGetUsers(params?: {
  search?: string
  role?: string
  currentQuota?: 'PAID' | 'PENDING'
  page?: number
  size?: number
}): Promise<UserListResponse> {
  const q = new URLSearchParams()
  if (params?.search) q.set('search', params.search)
  if (params?.role)   q.set('role',   params.role)
  if (params?.currentQuota) q.set('currentQuota', params.currentQuota)
  if (params?.page   != null) q.set('page', String(params.page))
  if (params?.size   != null) q.set('size', String(params.size))

  const response = await fetchWithAuth(`/api/users?${q}`)
  if (!response.ok) throw await parseError(response)

  const body: Paged<UserProfile> = await response.json()
  return {
    users:      body.items,
    total:      body.totalElements,
    page:       body.page,
    totalPages: body.totalPages,
  }
}

export interface AdminUpdateUserData {
  firstName: string
  lastName:  string
  phone?:    string | null
  birthDate: string
  role?:     string | null
  blocked?:  boolean | null
}

export async function adminUpdateUser(userId: string, data: AdminUpdateUserData): Promise<UserProfile> {
  const response = await fetchWithAuth(`/api/users/${userId}/admin`, {
    method: 'PUT',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function managementUpdateUser(userId: string, data: ManagementUpdateUserData): Promise<UserProfile> {
  const response = await fetchWithAuth(`/api/users/${userId}/management`, {
    method: 'PUT',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function adminDeleteUser(userId: string): Promise<void> {
  const response = await fetchWithAuth(`/api/users/${userId}`, { method: 'DELETE' })
  if (!response.ok) throw await parseError(response)
}

export async function changePassword(
  userId: string,
  data: { currentPassword: string; newPassword: string }
): Promise<void> {
  const response = await fetchWithAuth(`/api/users/${userId}/password`, {
    method: 'PUT',
    body:   JSON.stringify(data),
  })

  if (!response.ok) {
    throw await parseError(response)
  }
}

// ── Equipos ───────────────────────────────────────────────────────────────────

export interface Team {
  id:                  string
  name:                string
  province:            string
  locality:            string
  hasLogo:             boolean
  logoType:            string | null
  // Solo presentes en las respuestas de gestión para gestores/administradores.
  responsibleName?:     string
  responsibleLastName?: string
  phone?:               string | null
}

export interface TeamData {
  name:                string
  responsibleName:     string
  responsibleLastName: string
  phone:               string | null
  province:            string
  locality:            string
  logoBase64:          string | null
  logoType:            string | null
}

export function teamLogoUrl(id: string): string {
  return `${BASE_URL}/api/teams/${id}/logo`
}

export async function getTeams(page = 0, size = 25): Promise<Paged<Team>> {
  const response = await fetch(`${BASE_URL}/api/teams?page=${page}&size=${size}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function getManagedTeams(page = 0, size = 25): Promise<Paged<Team>> {
  const response = await fetchWithAuth(`/api/teams/admin?page=${page}&size=${size}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function createTeam(data: TeamData): Promise<Team> {
  const response = await fetchWithAuth('/api/teams', {
    method: 'POST',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function updateTeam(id: string, data: TeamData): Promise<Team> {
  const response = await fetchWithAuth(`/api/teams/${id}`, {
    method: 'PUT',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function deleteTeam(id: string): Promise<void> {
  const response = await fetchWithAuth(`/api/teams/${id}`, { method: 'DELETE' })
  if (!response.ok) throw await parseError(response)
}

// ── Documentación ─────────────────────────────────────────────────────────────

export interface DocumentItem {
  id:               string
  title:            string
  description:      string | null
  fileOriginalSize: number
  fileName:         string | null
  published:        boolean
  publishedAt:      string | null
  authorId:         string
  createdAt:        string
  updatedAt:        string
}

export interface DocumentData {
  title:       string
  description: string | null
  fileBase64:  string | null
  fileName:    string | null
  published:   boolean
}

export function documentFileUrl(id: string): string {
  return `${BASE_URL}/api/documents/${id}/file`
}

export async function getDocuments(page = 0, size = 25): Promise<Paged<DocumentItem>> {
  const response = await fetch(`${BASE_URL}/api/documents?page=${page}&size=${size}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function getAllDocuments(page = 0, size = 25): Promise<Paged<DocumentItem>> {
  const response = await fetchWithAuth(`/api/documents/all?page=${page}&size=${size}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function createDocument(data: Omit<DocumentData, never>): Promise<DocumentItem> {
  const response = await fetchWithAuth('/api/documents', {
    method: 'POST',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function updateDocument(id: string, data: DocumentData): Promise<DocumentItem> {
  const response = await fetchWithAuth(`/api/documents/${id}`, {
    method: 'PUT',
    body:   JSON.stringify(data),
  })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function deleteDocument(id: string): Promise<void> {
  const response = await fetchWithAuth(`/api/documents/${id}`, { method: 'DELETE' })
  if (!response.ok) throw await parseError(response)
}

// ── Cuotas anuales ───────────────────────────────────────────────────────────

export interface AnnualQuotaPrice {
  ageCategory: string
  label: string
  minimumAge: number | null
  maximumAge: number | null
  amount: number
}

export interface UserQuota {
  id: string
  year: number
  ageCategory: string
  ageCategoryLabel: string
  amount: number
  paymentStatus: 'PENDING' | 'PAID'
  paymentDate: string | null
  paidAt: string | null
  paymentSource: 'STRIPE' | 'MANUAL' | 'LEGACY' | null
  paidByUserId: string | null
}

export async function getAnnualQuotaPrices(year: number): Promise<AnnualQuotaPrice[]> {
  const response = await fetchWithAuth(`/api/quotas/prices/${year}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function saveAnnualQuotaPrices(year: number, prices: Pick<AnnualQuotaPrice, 'ageCategory' | 'amount'>[]): Promise<AnnualQuotaPrice[]> {
  const response = await fetchWithAuth(`/api/quotas/prices/${year}`, { method: 'PUT', body: JSON.stringify({ prices }) })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function getMyQuotas(): Promise<UserQuota[]> {
  const response = await fetchWithAuth('/api/quotas/my')
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function generateMyQuota(year: number): Promise<UserQuota> {
  const response = await fetchWithAuth(`/api/quotas/my/${year}`, { method: 'POST' })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function createStripeQuotaCheckout(year: number): Promise<{ sessionId: string; checkoutUrl: string }> {
  const response = await fetchWithAuth(`/api/quotas/my/${year}/checkout`, { method: 'POST' })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function markQuotaPaid(userId: string, year: number): Promise<UserQuota> {
  const response = await fetchWithAuth(`/api/quotas/users/${userId}/${year}/payment`, { method: 'PUT' })
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function getUserQuotas(userId: string): Promise<UserQuota[]> {
  const response = await fetchWithAuth(`/api/quotas/users/${userId}`)
  if (!response.ok) throw await parseError(response)
  return response.json()
}

export async function logoutUser(): Promise<void> {
  const response = await fetchWithAuth('/api/auth/logout', { method: 'POST' })
  if (!response.ok) throw await parseError(response)
}

// El backend usa CsrfTokenRequestAttributeHandler (no el XOR por defecto), así
// que el valor de la cookie XSRF-TOKEN (no HttpOnly a propósito) es exactamente
// el que hay que reenviar como cabecera. Se lee del navegador en cada petición
// en vez de cachear un valor obtenido una vez: si se cachea, cualquier cambio
// de la cookie fuera de ese momento concreto deja el valor cacheado obsoleto y
// el login (u otra petición mutante) falla con 403 aunque los datos sean correctos.
function readCsrfCookie(): string | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/)
  return match ? decodeURIComponent(match[1]) : null
}

async function getCsrfHeaders(): Promise<Record<string, string>> {
  if (typeof window === 'undefined') return {}

  let token = readCsrfCookie()
  if (!token) {
    const response = await fetch(`${BASE_URL}/api/auth/csrf`, {
      credentials: 'include',
      cache: 'no-store',
    })
    if (!response.ok) throw await parseError(response)
    token = readCsrfCookie()
    if (!token) {
      throw { status: response.status, detail: 'No se pudo inicializar la protección CSRF' } satisfies ApiError
    }
  }

  return { 'X-XSRF-TOKEN': token }
}

// The access token cookie is short-lived by design (see audit fix #4) — a
// dedup'd promise means concurrent 401s trigger a single refresh call, and
// all of them await its result instead of racing separate rotations.
let refreshInFlight: Promise<boolean> | null = null

async function refreshSession(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const csrfHeaders = await getCsrfHeaders()
        const response = await fetch(`${BASE_URL}/api/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...csrfHeaders },
        })
        return response.ok
      } catch {
        return false
      } finally {
        refreshInFlight = null
      }
    })()
  }
  return refreshInFlight
}

export async function fetchWithAuth(url: string, options: RequestInit = {}, isRetry = false): Promise<Response> {
  const method = (options.method ?? 'GET').toUpperCase()
  const csrfHeaders = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
    ? await getCsrfHeaders()
    : {}

  const response = await fetch(`${BASE_URL}${url}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...csrfHeaders,
      ...options.headers,
    },
  })

  // The access token just expired (normal, ~15 min lifetime) — try a silent
  // rotation via the refresh cookie before treating this as a logged-out user.
  if (response.status === 401 && !isRetry && (await refreshSession())) {
    return fetchWithAuth(url, options, true)
  }

  // Existing browser sessions from the Bearer-token version become invalid
  // after this migration; do not leave a misleading authenticated UI state.
  if (response.status === 401 && typeof window !== 'undefined') {
    localStorage.removeItem('aelb_session')
    localStorage.removeItem('aelb_token')
  }

  return response
}
