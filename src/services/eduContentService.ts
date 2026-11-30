import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../api/axiosConfig';

export interface CurriculumChapter {
  id: string;
  bookId: string;
  order: number;
  titleFa: string;
  topics?: any[];
}

export interface CurriculumSubject {
  id: string;
  nameFa: string;
  colorToken?: string;
  gradeLevels?: number[];
  fields?: string[];
  chapters?: CurriculumChapter[];
}

export interface EduImageMeta {
  url?: string | null;
  imageType?: 'real_cover' | 'graphic' | 'placeholder' | 'none';
  source?: string;
  status?: 'approved' | 'pending' | 'needs_image';
}

export interface EduLevelItem {
  _id: string;
  stableId: string;
  name: string;
  code: string;
  order: number;
  isActive: boolean;
  image?: EduImageMeta | null;
  gradesCount?: number;
  fieldsCount?: number;
  booksCount?: number;
}

export interface EduGradeItem {
  _id: string;
  stableId: string;
  name: string;
  numericOrder?: number;
  order: number;
  image?: EduImageMeta | null;
  booksCount?: number;
}

export interface EduFieldItem {
  _id: string;
  stableId: string;
  name: string;
  order: number;
  image?: EduImageMeta | null;
}

export interface EduLevelsAndGradesResponse {
  level: EduLevelItem;
  grades: EduGradeItem[];
  fields: EduFieldItem[];
}

export interface EduBookResourceCounts {
  hasMainPdf: boolean;
  hasStepByStep: boolean;
  notesCount: number;
  videosCount: number;
  customCount: number;
}

export type EduResourceCategory = 'main_pdf' | 'step_by_step' | 'note' | 'video' | 'custom';
export type EduResourceContentType = 'pdf' | 'video' | 'text' | 'image' | 'link';

export interface EduResourceItem {
  _id: string;
  category: EduResourceCategory;
  customSectionId?: string | null;
  contentType: EduResourceContentType;
  title: string;
  description?: string;
  fileUrl?: string | null;
  textContent?: string | null;
  fileSizeBytes?: number;
  durationSeconds?: number;
  chapterId?: string | null;
  lessonId?: string | null;
  order?: number;
}

export interface EduCustomSectionItem {
  _id: string;
  title: string;
  description?: string;
  icon?: string;
  order?: number;
  items: EduResourceItem[];
}

export interface EduQuestionItem {
  _id: string;
  type: string;
  difficulty?: string;
  questionText: string;
  answerText?: string;
  options?: string[];
  correctAnswerIndex?: number;
  pageNumber?: number;
  bookTitle?: string;
  imageUrl?: string | null;
}

export interface EduQuestionsResponse {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  availableTypes: string[];
  availableDifficulties: string[];
  items: EduQuestionItem[];
}

export interface EduBookItem {
  _id: string;
  stableId: string;
  title: string;
  levelId: string;
  gradeId: string;
  fieldId?: string | null;
  structure: 'chapter' | 'lesson';
  keywords: string[];
  image?: EduImageMeta | null;
  chaptersCount?: number;
  lessonsCount?: number;
  resourceCounts?: EduBookResourceCounts;
  studentProgress?: {
    completedCount: number;
    inProgressCount: number;
    needsReviewCount: number;
  };
}

export interface EduLessonItem {
  _id: string;
  stableId: string;
  jsonKey?: string;
  title: string;
  keywords: string[];
  studyStatus?: 'not_started' | 'in_progress' | 'completed' | 'needs_review';
}

export interface EduChapterItem {
  _id: string;
  stableId: string;
  jsonKey?: string;
  title: string;
  keywords: string[];
  hasEmptyLessons?: boolean;
  studyStatus?: 'not_started' | 'in_progress' | 'completed' | 'needs_review';
  lessons: EduLessonItem[];
}

export interface EduBookDetail extends EduBookItem {
  chapters: EduChapterItem[];
  resources?: {
    mainPdfs: EduResourceItem[];
    stepBySteps: EduResourceItem[];
    notes: EduResourceItem[];
    videos: EduResourceItem[];
  };
  customSections?: EduCustomSectionItem[];
  questionBankSummary?: {
    totalQuestions: number;
    linkedBookIds: string[];
  };
}

export interface EduSearchHit {
  itemType: 'chapter' | 'lesson';
  _id: string;
  stableId: string;
  bookId: string;
  bookTitle: string;
  chapterId?: string;
  title: string;
  keywords: string[];
}

export interface EduPlannerCurriculumResponse {
  grade?: EduGradeItem | null;
  field?: EduFieldItem | null;
  subjects: CurriculumSubject[];
  contentLimitationNotice?: string;
}

export interface EduPlannerSessionItem {
  bookId?: string;
  bookTitle?: string;
  chapterId?: string;
  chapterTitle?: string;
  lessonId?: string;
  lessonTitle?: string;
  dayOffset?: number;
  durationMinutes?: number;
  focusType?: 'study' | 'review' | 'weak_fix';
  matchedKeywords?: string[];
}

export interface EduPlannerGenerateResponse {
  horizon: 'daily' | 'weekly' | 'monthly' | 'review';
  daysCount: number;
  grade?: EduGradeItem | null;
  field?: EduFieldItem | null;
  booksCount: number;
  weakMatchedCount: number;
  sessions: EduPlannerSessionItem[];
  contentLimitationNotice?: string;
}

const CACHE_PREFIX = '@kitayar_edu_content_v1:';

async function readCache<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function writeCache<T>(key: string, data: T): Promise<void> {
  try {
    await AsyncStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(data));
  } catch {
    // Non-critical cache failure
  }
}

async function getWithPublicFallback<T>(
  studentPath: string,
  publicPath: string,
  params?: Record<string, any>
): Promise<T> {
  try {
    const res = await api.get(studentPath, { params });
    if (res.data?.success && res.data?.data !== undefined) {
      return res.data.data as T;
    }
    throw new Error('Unexpected student edu-content response');
  } catch (err: any) {
    const status = err?.response?.status;
    // Retry on public mirror when user is unauthenticated or role-gated
    if (status === 401 || status === 403 || !status) {
      const pubRes = await api.get(publicPath, { params });
      if (pubRes.data?.success && pubRes.data?.data !== undefined) {
        return pubRes.data.data as T;
      }
    }
    throw err;
  }
}

export function resolveEduMediaUrl(imagePath?: string | null): string | null {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  const baseHost = (api.defaults.baseURL || 'https://api.kitayar.ir/api').replace(/\/api\/?$/, '');
  return `${baseHost}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
}

export const eduContentService = {
  async getLevels(): Promise<EduLevelItem[]> {
    const cacheKey = 'levels';
    try {
      const data = await getWithPublicFallback<EduLevelItem[]>(
        '/student/edu-content/levels',
        '/public/edu-content/levels'
      );
      if (Array.isArray(data) && data.length > 0) {
        await writeCache(cacheKey, data);
      }
      return Array.isArray(data) ? data : [];
    } catch (err) {
      const cached = await readCache<EduLevelItem[]>(cacheKey);
      if (cached && cached.length > 0) return cached;
      throw err;
    }
  },

  async getGradesAndFields(levelId: string): Promise<EduLevelsAndGradesResponse> {
    const cacheKey = `grades_${levelId}`;
    try {
      const data = await getWithPublicFallback<EduLevelsAndGradesResponse>(
        `/student/edu-content/levels/${levelId}/grades`,
        `/public/edu-content/levels/${levelId}/grades`
      );
      await writeCache(cacheKey, data);
      return data;
    } catch (err) {
      const cached = await readCache<EduLevelsAndGradesResponse>(cacheKey);
      if (cached) return cached;
      throw err;
    }
  },

  async getBooks(params: {
    levelId?: string;
    gradeId?: string;
    fieldId?: string;
    q?: string;
  }): Promise<EduBookItem[]> {
    const cleanParams: Record<string, string> = {};
    if (params.levelId) cleanParams.levelId = params.levelId;
    if (params.gradeId) cleanParams.gradeId = params.gradeId;
    if (params.fieldId) cleanParams.fieldId = params.fieldId;
    if (params.q?.trim()) cleanParams.q = params.q.trim();

    const cacheKey = `books_${cleanParams.levelId || 'all'}_${cleanParams.gradeId || 'all'}_${cleanParams.fieldId || 'none'}`;
    try {
      const data = await getWithPublicFallback<EduBookItem[]>(
        '/student/edu-content/books',
        '/public/edu-content/books',
        cleanParams
      );
      if (!cleanParams.q && Array.isArray(data)) {
        await writeCache(cacheKey, data);
      }
      return Array.isArray(data) ? data : [];
    } catch (err) {
      if (!cleanParams.q) {
        const cached = await readCache<EduBookItem[]>(cacheKey);
        if (cached) return cached;
      }
      throw err;
    }
  },

  async getBookDetail(bookId: string): Promise<EduBookDetail> {
    const cacheKey = `book_detail_${bookId}`;
    try {
      const data = await getWithPublicFallback<EduBookDetail>(
        `/student/edu-content/books/${bookId}`,
        `/public/edu-content/books/${bookId}`
      );
      await writeCache(cacheKey, data);
      return data;
    } catch (err) {
      const cached = await readCache<EduBookDetail>(cacheKey);
      if (cached) return cached;
      throw err;
    }
  },

  async getBookQuestions(
    bookId: string,
    params?: {
      type?: string;
      difficulty?: string;
      q?: string;
      page?: number;
      limit?: number;
    }
  ): Promise<EduQuestionsResponse> {
    const query: Record<string, string> = {};
    if (params?.type) query.type = params.type;
    if (params?.difficulty) query.difficulty = params.difficulty;
    if (params?.q?.trim()) query.q = params.q.trim();
    if (params?.page) query.page = String(params.page);
    if (params?.limit) query.limit = String(params.limit);

    return getWithPublicFallback<EduQuestionsResponse>(
      `/student/edu-content/books/${bookId}/questions`,
      `/public/edu-content/books/${bookId}/questions`,
      query
    );
  },

  async searchByKeywords(params: {
    q: string;
    gradeId?: string;
    fieldId?: string;
  }): Promise<EduSearchHit[]> {
    const query: Record<string, string> = { q: params.q.trim() };
    if (params.gradeId) query.gradeId = params.gradeId;
    if (params.fieldId) query.fieldId = params.fieldId;

    const data = await getWithPublicFallback<EduSearchHit[]>(
      '/student/edu-content/search',
      '/public/edu-content/search',
      query
    );
    return Array.isArray(data) ? data : [];
  },

  async recordStudyProgress(payload: {
    itemType: 'book' | 'chapter' | 'lesson';
    itemId: string;
    stableId: string;
    bookId: string;
    chapterId?: string;
    status: 'in_progress' | 'completed' | 'needs_review';
    mastery?: number;
    weakScore?: number;
    studyMinutes?: number;
  }): Promise<boolean> {
    try {
      const res = await api.post('/student/edu-content/progress', payload);
      return Boolean(res.data?.success);
    } catch {
      return false;
    }
  },

  async saveStudentEduSelection(payload: {
    eduLevelId?: string;
    eduGradeId?: string;
    eduFieldId?: string | null;
    selectedBookIds?: string[];
  }): Promise<boolean> {
    try {
      const res = await api.put('/student/profile', payload);
      return Boolean(res.data?.success);
    } catch {
      return false;
    }
  },

  async getPlannerCurriculum(params: {
    gradeId?: string;
    fieldId?: string;
    grade?: number;
    field?: string;
  }): Promise<EduPlannerCurriculumResponse> {
    const cleanParams: Record<string, any> = {};
    if (params.gradeId) cleanParams.gradeId = params.gradeId;
    if (params.fieldId) cleanParams.fieldId = params.fieldId;
    if (params.grade !== undefined) cleanParams.grade = params.grade;
    if (params.field) cleanParams.field = params.field;

    const cacheKey = `planner_curr_${cleanParams.gradeId || cleanParams.grade || 'def'}_${cleanParams.fieldId || cleanParams.field || 'none'}`;
    try {
      const res = await api
        .get('/student/edu-content/planner/curriculum', { params: cleanParams })
        .catch(async (err) => {
          const status = err?.response?.status;
          if (status === 401 || status === 403 || !status) {
            return api.get('/public/edu-content/planner/curriculum', { params: cleanParams });
          }
          throw err;
        });

      const payload: EduPlannerCurriculumResponse = {
        ...(res.data?.data || { subjects: [] }),
        contentLimitationNotice:
        res.data?.contentLimitationNotice || res.data?.data?.contentLimitationNotice,
      };
      if (Array.isArray(payload.subjects) && payload.subjects.length > 0) {
        await writeCache(cacheKey, payload);
      }
      return payload;
    } catch (err) {
      const cached = await readCache<EduPlannerCurriculumResponse>(cacheKey);
      if (cached) return cached;
      throw err;
    }
  },

  async generateAiStudyPlan(payload: {
    gradeId?: string;
    fieldId?: string;
    numericGrade?: number;
    fieldSlug?: string;
    horizon?: 'daily' | 'weekly' | 'monthly' | 'review';
    weakTopicQuery?: string;
    dailyMinutes?: number;
  }): Promise<EduPlannerGenerateResponse> {
    const res = await api
      .post('/student/edu-content/planner/generate', payload)
      .catch(async (err) => {
        const status = err?.response?.status;
        if (status === 401 || status === 403 || !status) {
          return api.post('/public/edu-content/planner/generate', payload);
        }
        throw err;
      });

    return {
      ...(res.data?.data || {
        horizon: payload.horizon || 'weekly',
        daysCount: 7,
        booksCount: 0,
        weakMatchedCount: 0,
        sessions: [],
      }),
      contentLimitationNotice:
        res.data?.contentLimitationNotice || res.data?.data?.contentLimitationNotice,
    };
  },
};
