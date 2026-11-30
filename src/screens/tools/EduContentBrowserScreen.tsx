import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ScrollView,
  Image,
  ActivityIndicator,
  BackHandler,
  Modal,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SvgUri } from 'react-native-svg';
import {
  ArrowRight,
  Search,
  BookOpen,
  Layers,
  Tag,
  CheckCircle2,
  RotateCcw,
  Calendar,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  AlertCircle,
  X,
  FileText,
  BookMarked,
  StickyNote,
  PlayCircle,
  HelpCircle,
  Sparkles,
  Play,
  Pause,
  ExternalLink,
  Eye,
  EyeOff,
  ListChecks,
  GraduationCap,
} from 'lucide-react-native';
import { useTheme } from '../../context/ThemeContext';
import { showError, showInfo } from '../../components/feedback';
import { FONT_FAMILY } from '../../theme/typography';
import KitayarVideo from '../../components/KitayarVideo';
import {
  eduContentService,
  resolveEduMediaUrl,
  EduLevelItem,
  EduGradeItem,
  EduFieldItem,
  EduBookItem,
  EduBookDetail,
  EduChapterItem,
  EduLessonItem,
  EduSearchHit,
  EduImageMeta,
  EduResourceItem,
  EduCustomSectionItem,
  EduQuestionItem,
  EduQuestionsResponse,
} from '../../services/eduContentService';

type BrowserStage = 'grades' | 'books' | 'book_detail';
type BookSubPanel = 'overview' | 'notes' | 'videos' | 'questions' | 'custom' | 'chapters';

const EduAssetThumbnail = React.memo(
  ({
    image,
    size,
    height,
    accentColor,
    bgColor,
    borderRadius = 14,
  }: {
    image?: EduImageMeta | null;
    size: number;
    height?: number;
    accentColor: string;
    bgColor: string;
    borderRadius?: number;
  }) => {
    const [failed, setFailed] = useState(false);
    const boxHeight = height ?? size;
    const fullUrl =
      image?.url && image?.status !== 'needs_image' && image?.imageType !== 'none'
        ? resolveEduMediaUrl(image.url)
        : null;

    if (!fullUrl || failed) {
      return (
        <View
          style={[
            styles.thumbPlaceholder,
            {
              width: size,
              height: boxHeight,
              borderRadius,
              backgroundColor: bgColor,
            },
          ]}
        >
          <BookOpen size={Math.round(Math.min(size, boxHeight) * 0.42)} color={accentColor} />
        </View>
      );
    }

    if (fullUrl.toLowerCase().endsWith('.svg')) {
      return (
        <View
          style={[
            styles.thumbFrame,
            {
              width: size,
              height: boxHeight,
              borderRadius,
              backgroundColor: bgColor,
            },
          ]}
        >
          <SvgUri
            uri={fullUrl}
            width={Math.max(24, size - 8)}
            height={Math.max(24, boxHeight - 8)}
            onError={() => setFailed(true)}
          />
        </View>
      );
    }

    return (
      <Image
        source={{ uri: fullUrl }}
        style={{ width: size, height: boxHeight, borderRadius, backgroundColor: bgColor }}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
    );
  }
);

const GradeGridCard = React.memo(
  ({
    grade,
    colors,
    onPress,
  }: {
    grade: EduGradeItem;
    colors: any;
    onPress: (grade: EduGradeItem) => void;
  }) => {
    const handlePress = useCallback(() => onPress(grade), [onPress, grade]);
    return (
      <TouchableOpacity
        style={[
          styles.gradeCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            shadowColor: colors.shadow,
          },
        ]}
        activeOpacity={0.82}
        onPress={handlePress}
      >
        <View style={[styles.gradeImageWrap, { backgroundColor: colors.primaryLight }]}>
          <EduAssetThumbnail
            image={grade.image}
            size={84}
            height={84}
            accentColor={colors.primary}
            bgColor={colors.primaryLight}
            borderRadius={16}
          />
        </View>
        <Text style={[styles.gradeCardTitle, { color: colors.text }]} numberOfLines={2}>
          {grade.name}
        </Text>
        <View style={[styles.gradeCountPill, { backgroundColor: colors.surfaceSubtle }]}>
          <Text style={[styles.gradeCountText, { color: colors.textSecondary }]}>
            {grade.booksCount ?? 0} کتاب درسی
          </Text>
        </View>
      </TouchableOpacity>
    );
  }
);

const BookCardItem = React.memo(
  ({
    book,
    colors,
    onPress,
  }: {
    book: EduBookItem;
    colors: any;
    onPress: (book: EduBookItem) => void;
  }) => {
    const handlePress = useCallback(() => onPress(book), [onPress, book]);
    const structureLabel = book.structure === 'lesson' ? 'درس‌محور' : 'فصل‌محور';
    const counts = book.resourceCounts;

    return (
      <TouchableOpacity
        style={[
          styles.bookCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            shadowColor: colors.shadow,
          },
        ]}
        activeOpacity={0.8}
        onPress={handlePress}
      >
        <EduAssetThumbnail
          image={book.image}
          size={66}
          height={86}
          accentColor={colors.primary}
          bgColor={colors.primaryLight}
          borderRadius={12}
        />
        <View style={styles.bookCardBody}>
          <View style={styles.bookTitleRow}>
            <Text style={[styles.bookTitle, { color: colors.text }]} numberOfLines={2}>
              {book.title}
            </Text>
            <View style={[styles.structureBadge, { backgroundColor: colors.infoLight }]}>
              <Text style={[styles.structureBadgeText, { color: colors.info }]}>
                {structureLabel}
              </Text>
            </View>
          </View>

          <View style={styles.bookStatsRow}>
            <Text style={[styles.bookStatText, { color: colors.textSecondary }]}>
              {book.structure === 'chapter'
                ? `${book.chaptersCount ?? 0} فصل • ${book.lessonsCount ?? 0} درس`
                : `${book.chaptersCount ?? 0} درس`}
            </Text>
          </View>

          <View style={styles.resourceBadgeRow}>
            {counts?.hasMainPdf && (
              <View style={[styles.miniPill, { backgroundColor: colors.primaryLight }]}>
                <Text style={[styles.miniPillText, { color: colors.primaryDark }]}>PDF کتاب</Text>
              </View>
            )}
            {counts?.hasStepByStep && (
              <View style={[styles.miniPill, { backgroundColor: colors.successLight }]}>
                <Text style={[styles.miniPillText, { color: colors.success }]}>گام‌به‌گام</Text>
              </View>
            )}
            {(counts?.notesCount ?? 0) > 0 && (
              <View style={[styles.miniPill, { backgroundColor: colors.warningLight }]}>
                <Text style={[styles.miniPillText, { color: colors.warning }]}>
                  {counts?.notesCount} جزوه
                </Text>
              </View>
            )}
            {(counts?.videosCount ?? 0) > 0 && (
              <View style={[styles.miniPill, { backgroundColor: colors.infoLight }]}>
                <Text style={[styles.miniPillText, { color: colors.info }]}>
                  {counts?.videosCount} ویدیو
                </Text>
              </View>
            )}
            {(counts?.customCount ?? 0) > 0 && (
              <View style={[styles.miniPill, { backgroundColor: colors.accentLight }]}>
                <Text style={[styles.miniPillText, { color: colors.primaryDark }]}>بخش ویژه</Text>
              </View>
            )}
          </View>
        </View>
        <ChevronLeft size={18} color={colors.textMuted} />
      </TouchableOpacity>
    );
  }
);

const QuestionCardItem = React.memo(
  ({
    item,
    index,
    colors,
  }: {
    item: EduQuestionItem;
    index: number;
    colors: any;
  }) => {
    const [showAnswer, setShowAnswer] = useState(false);
    const hasAnswer =
      Boolean(item.answerText?.trim()) ||
      (typeof item.correctAnswerIndex === 'number' &&
        Array.isArray(item.options) &&
        Boolean(item.options[item.correctAnswerIndex]));

    return (
      <View
        style={[
          styles.questionCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.questionHeaderRow}>
          <Text style={[styles.questionIndexText, { color: colors.primary }]}>
            سوال {index + 1}
          </Text>
          <View style={styles.questionTagRow}>
            {item.type ? (
              <View style={[styles.miniPill, { backgroundColor: colors.infoLight }]}>
                <Text style={[styles.miniPillText, { color: colors.info }]}>{item.type}</Text>
              </View>
            ) : null}
            {item.difficulty ? (
              <View
                style={[
                  styles.miniPill,
                  {
                    backgroundColor:
                      item.difficulty === 'دشوار'
                        ? colors.dangerLight
                        : item.difficulty === 'متوسط'
                        ? colors.warningLight
                        : colors.successLight,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.miniPillText,
                    {
                      color:
                        item.difficulty === 'دشوار'
                          ? colors.danger
                          : item.difficulty === 'متوسط'
                          ? colors.warning
                          : colors.success,
                    },
                  ]}
                >
                  {item.difficulty}
                </Text>
              </View>
            ) : null}
            {typeof item.pageNumber === 'number' && item.pageNumber > 0 ? (
              <View style={[styles.miniPill, { backgroundColor: colors.surfaceSubtle }]}>
                <Text style={[styles.miniPillText, { color: colors.textSecondary }]}>
                  ص {item.pageNumber}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <Text style={[styles.questionBodyText, { color: colors.text }]}>{item.questionText}</Text>

        {item.imageUrl ? (
          <Image
            source={{ uri: resolveEduMediaUrl(item.imageUrl) || undefined }}
            style={[styles.questionImage, { backgroundColor: colors.surfaceSubtle }]}
            resizeMode="contain"
          />
        ) : null}

        {Array.isArray(item.options) && item.options.length > 0 && (
          <View style={styles.optionsList}>
            {item.options.map((opt, oIdx) => {
              const isCorrectOption = showAnswer && item.correctAnswerIndex === oIdx;
              return (
                <View
                  key={`${item._id}_opt_${oIdx}`}
                  style={[
                    styles.optionRow,
                    {
                      backgroundColor: isCorrectOption ? colors.successLight : colors.surfaceSubtle,
                      borderColor: isCorrectOption ? colors.success : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.optionNum,
                      { color: isCorrectOption ? colors.success : colors.textSecondary },
                    ]}
                  >
                    {oIdx + 1})
                  </Text>
                  <Text
                    style={[
                      styles.optionText,
                      { color: isCorrectOption ? colors.success : colors.text },
                    ]}
                  >
                    {opt}
                  </Text>
                </View>
              );
            })}
          </View>
        )}

        {hasAnswer && (
          <TouchableOpacity
            style={[
              styles.answerToggleBtn,
              {
                backgroundColor: showAnswer ? colors.primaryLight : colors.surfaceSubtle,
                borderColor: showAnswer ? colors.primarySoft : colors.border,
              },
            ]}
            onPress={() => setShowAnswer((prev) => !prev)}
          >
            {showAnswer ? (
              <EyeOff size={15} color={colors.primaryDark} />
            ) : (
              <Eye size={15} color={colors.textSecondary} />
            )}
            <Text
              style={[
                styles.answerToggleText,
                { color: showAnswer ? colors.primaryDark : colors.textSecondary },
              ]}
            >
              {showAnswer ? 'مخفی کردن پاسخ' : 'مشاهده پاسخ تشریحی / کلید'}
            </Text>
          </TouchableOpacity>
        )}

        {showAnswer && hasAnswer && (
          <View
            style={[
              styles.answerBox,
              { backgroundColor: colors.successLight, borderColor: colors.success },
            ]}
          >
            {typeof item.correctAnswerIndex === 'number' &&
              Array.isArray(item.options) &&
              item.options[item.correctAnswerIndex] && (
                <Text style={[styles.answerKeyText, { color: colors.success }]}>
                  گزینه صحیح: {item.correctAnswerIndex + 1} (
                  {item.options[item.correctAnswerIndex]})
                </Text>
              )}
            {item.answerText ? (
              <Text style={[styles.answerBodyText, { color: colors.text }]}>{item.answerText}</Text>
            ) : null}
          </View>
        )}
      </View>
    );
  }
);

export const EduContentBrowserScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { colors } = useTheme();

  const initialLevelId = route.params?.initialLevelId as string | undefined;
  const initialGradeId = route.params?.initialGradeId as string | undefined;
  const initialFieldId = route.params?.initialFieldId as string | undefined;

  // Stage navigation state
  const [stage, setStage] = useState<BrowserStage>(initialGradeId ? 'books' : 'grades');
  const [subPanel, setSubPanel] = useState<BookSubPanel>('overview');

  // Level, grade, field data
  const [levels, setLevels] = useState<EduLevelItem[]>([]);
  const [selectedLevelId, setSelectedLevelId] = useState<string | undefined>(initialLevelId);

  const [grades, setGrades] = useState<EduGradeItem[]>([]);
  const [fields, setFields] = useState<EduFieldItem[]>([]);
  const [selectedGradeId, setSelectedGradeId] = useState<string | undefined>(initialGradeId);
  const [selectedFieldId, setSelectedFieldId] = useState<string | undefined>(initialFieldId);

  // Books & keyword search
  const [books, setBooks] = useState<EduBookItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<EduSearchHit[]>([]);
  const [searchingKeywords, setSearchingKeywords] = useState(false);

  // Loading & error state
  const [loadingLevels, setLoadingLevels] = useState(true);
  const [loadingGrades, setLoadingGrades] = useState(false);
  const [loadingBooks, setLoadingBooks] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [profileSavedBanner, setProfileSavedBanner] = useState(false);

  // Book detail & chapters
  const [selectedBookDetail, setSelectedBookDetail] = useState<EduBookDetail | null>(null);
  const [expandedChapterIds, setExpandedChapterIds] = useState<Record<string, boolean>>({});
  const [selectedCustomSection, setSelectedCustomSection] = useState<EduCustomSectionItem | null>(
    null
  );

  // Sample Questions panel state
  const [questionsData, setQuestionsData] = useState<EduQuestionsResponse | null>(null);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [qTypeFilter, setQTypeFilter] = useState<string>('');
  const [qDifficultyFilter, setQDifficultyFilter] = useState<string>('');
  const [qSearchText, setQSearchText] = useState<string>('');
  const [qPage, setQPage] = useState<number>(1);

  // Modals: Video Player (Kotlin KitayarVideo), Text Reader, PDF Picker
  const [activeVideoItem, setActiveVideoItem] = useState<EduResourceItem | null>(null);
  const [videoPaused, setVideoPaused] = useState(false);
  const [videoProgressText, setVideoProgressText] = useState('');
  const videoRef = useRef<{ seek: (seconds: number) => void } | null>(null);

  const [activeTextItem, setActiveTextItem] = useState<EduResourceItem | null>(null);
  const [activeImageItem, setActiveImageItem] = useState<EduResourceItem | null>(null);
  const [pdfPickerState, setPdfPickerState] = useState<{
    title: string;
    items: EduResourceItem[];
  } | null>(null);

  const activeLevel = useMemo(
    () => levels.find((l) => l._id === selectedLevelId),
    [levels, selectedLevelId]
  );
  const activeGrade = useMemo(
    () => grades.find((g) => g._id === selectedGradeId),
    [grades, selectedGradeId]
  );
  const activeField = useMemo(
    () => fields.find((f) => f._id === selectedFieldId),
    [fields, selectedFieldId]
  );

  const handleBack = useCallback(() => {
    if (stage === 'book_detail') {
      if (subPanel !== 'overview') {
        setSubPanel('overview');
        return;
      }
      setSelectedBookDetail(null);
      setQuestionsData(null);
      setSelectedCustomSection(null);
      setStage('books');
      return;
    }
    if (stage === 'books') {
      setBooks([]);
      setSearchQuery('');
      setSearchHits([]);
      setStage('grades');
      return;
    }
    navigation.goBack();
  }, [stage, subPanel, navigation]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeVideoItem) {
        setActiveVideoItem(null);
        return true;
      }
      if (activeTextItem) {
        setActiveTextItem(null);
        return true;
      }
      if (activeImageItem) {
        setActiveImageItem(null);
        return true;
      }
      if (pdfPickerState) {
        setPdfPickerState(null);
        return true;
      }
      if (stage !== 'grades') {
        handleBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stage, activeVideoItem, activeTextItem, activeImageItem, pdfPickerState, handleBack]);

  // 1. Load Levels initially
  useEffect(() => {
    let active = true;
    const loadLevels = async () => {
      try {
        setLoadingLevels(true);
        setErrorMsg(null);
        const data = await eduContentService.getLevels();
        if (!active) return;
        setLevels(data);
        if (data.length > 0) {
          const match = initialLevelId ? data.find((l) => l._id === initialLevelId) : data[0];
          setSelectedLevelId(match?._id || data[0]._id);
        }
      } catch {
        if (active) setErrorMsg('خطا در دریافت لیست مقاطع آموزشی از سرور');
      } finally {
        if (active) setLoadingLevels(false);
      }
    };
    loadLevels();
    return () => {
      active = false;
    };
  }, [initialLevelId]);

  // 2. Load Grades & Fields whenever active Level changes
  useEffect(() => {
    if (!selectedLevelId) return;
    let active = true;
    const loadGrades = async () => {
      try {
        setLoadingGrades(true);
        setErrorMsg(null);
        const res = await eduContentService.getGradesAndFields(selectedLevelId);
        if (!active) return;
        const nextGrades = res.grades || [];
        const nextFields = res.fields || [];
        setGrades(nextGrades);
        setFields(nextFields);

        setSelectedGradeId((prev) => {
          if (prev && nextGrades.some((g) => g._id === prev)) return prev;
          return nextGrades[0]?._id;
        });

        setSelectedFieldId((prev) => {
          if (nextFields.length === 0) return undefined;
          if (prev && nextFields.some((f) => f._id === prev)) return prev;
          return nextFields[0]?._id;
        });
      } catch {
        if (active) setErrorMsg('خطا در دریافت پایه‌ها و رشته‌ها');
      } finally {
        if (active) setLoadingGrades(false);
      }
    };
    loadGrades();
    return () => {
      active = false;
    };
  }, [selectedLevelId]);

  // 3. Load Books when on 'books' stage & level/grade/field selected
  useEffect(() => {
    if (stage !== 'books') return;
    if (!selectedLevelId || !selectedGradeId) return;
    if (fields.length > 0 && !selectedFieldId) return;
    let active = true;
    const loadBooks = async () => {
      try {
        setLoadingBooks(true);
        setErrorMsg(null);
        const data = await eduContentService.getBooks({
          levelId: selectedLevelId,
          gradeId: selectedGradeId,
          fieldId: fields.length > 0 ? selectedFieldId : undefined,
        });
        if (active) setBooks(data);
      } catch {
        if (active) setErrorMsg('خطا در دریافت کتاب‌های این پایه');
      } finally {
        if (active) setLoadingBooks(false);
      }
    };
    loadBooks();
    return () => {
      active = false;
    };
  }, [stage, selectedLevelId, selectedGradeId, selectedFieldId, fields.length]);

  // Debounced keyword search on books stage
  useEffect(() => {
    if (stage !== 'books') return;
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchHits([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        setSearchingKeywords(true);
        const hits = await eduContentService.searchByKeywords({
          q: trimmed,
          gradeId: selectedGradeId,
          fieldId: fields.length > 0 ? selectedFieldId : undefined,
        });
        setSearchHits(hits);
      } catch {
        setSearchHits([]);
      } finally {
        setSearchingKeywords(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [stage, searchQuery, selectedGradeId, selectedFieldId, fields.length]);

  // Load Question Bank samples whenever active book + questions panel or filters change
  useEffect(() => {
    if (stage !== 'book_detail' || subPanel !== 'questions' || !selectedBookDetail) return;
    let active = true;
    const fetchQuestions = async () => {
      try {
        setLoadingQuestions(true);
        const res = await eduContentService.getBookQuestions(selectedBookDetail._id, {
          type: qTypeFilter || undefined,
          difficulty: qDifficultyFilter || undefined,
          q: qSearchText.trim() || undefined,
          page: qPage,
          limit: 15,
        });
        if (active) setQuestionsData(res);
      } catch {
        if (active) setErrorMsg('خطا در دریافت نمونه سوالات کتاب');
      } finally {
        if (active) setLoadingQuestions(false);
      }
    };
    fetchQuestions();
    return () => {
      active = false;
    };
  }, [stage, subPanel, selectedBookDetail, qTypeFilter, qDifficultyFilter, qSearchText, qPage]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        (b.keywords || []).some((k) => k.toLowerCase().includes(q))
    );
  }, [books, searchQuery]);

  const handleSelectLevel = useCallback((levelId: string) => {
    setSelectedLevelId(levelId);
    setSelectedBookDetail(null);
    setStage('grades');
  }, []);

  const handleSelectGrade = useCallback((grade: EduGradeItem) => {
    setSelectedGradeId(grade._id);
    setSearchQuery('');
    setSearchHits([]);
    setStage('books');
  }, []);

  const handleOpenBook = useCallback(async (book: EduBookItem | { _id: string }) => {
    try {
      setLoadingDetail(true);
      setErrorMsg(null);
      const detail = await eduContentService.getBookDetail(book._id);
      setSelectedBookDetail(detail);
      setSubPanel('overview');
      setQuestionsData(null);
      setQTypeFilter('');
      setQDifficultyFilter('');
      setQSearchText('');
      setQPage(1);
      setSelectedCustomSection(detail.customSections?.[0] || null);
      const expanded: Record<string, boolean> = {};
      if (detail.chapters.length > 0) {
        expanded[detail.chapters[0]._id] = true;
      }
      setExpandedChapterIds(expanded);
      setStage('book_detail');
    } catch {
      setErrorMsg('خطا در دریافت جزئیات و منابع کتاب');
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const openPdfInNativeReader = useCallback(
    (resource: EduResourceItem) => {
      const url = resolveEduMediaUrl(resource.fileUrl);
      if (!url) {
        showError('آدرس فایل PDF برای این مورد ثبت نشده است.', 'فایل در دسترس نیست');
        return;
      }
      setPdfPickerState(null);
      navigation.navigate('PdfReaderScreen', {
        path: url,
        title: resource.title,
      });
    },
    [navigation]
  );

  const handleOpenPdfCollection = useCallback(
    (title: string, items: EduResourceItem[], emptyMessage: string) => {
      if (!items || items.length === 0) {
        showInfo(emptyMessage, title);
        return;
      }
      if (items.length === 1) {
        openPdfInNativeReader(items[0]);
        return;
      }
      setPdfPickerState({ title, items });
    },
    [openPdfInNativeReader]
  );

  const handleOpenResourceItem = useCallback(
    async (item: EduResourceItem) => {
      if (item.contentType === 'pdf') {
        openPdfInNativeReader(item);
        return;
      }
      if (item.contentType === 'video') {
        const videoUrl = resolveEduMediaUrl(item.fileUrl);
        if (!videoUrl) {
          showError('فایل یا لینک ویدیو ثبت نشده است.');
          return;
        }
        setVideoPaused(false);
        setVideoProgressText('');
        setActiveVideoItem(item);
        return;
      }
      if (item.contentType === 'text') {
        setActiveTextItem(item);
        return;
      }
      if (item.contentType === 'image') {
        setActiveImageItem(item);
        return;
      }
      if (item.contentType === 'link' && item.fileUrl) {
        const targetUrl = resolveEduMediaUrl(item.fileUrl) || item.fileUrl;
        try {
          await Linking.openURL(targetUrl);
        } catch {
          showError('امکان باز کردن لینک وجود ندارد.');
        }
      }
    },
    [openPdfInNativeReader]
  );

  const handleToggleChapter = useCallback((chapterId: string) => {
    setExpandedChapterIds((prev) => ({ ...prev, [chapterId]: !prev[chapterId] }));
  }, []);

  const handleMarkStatus = useCallback(
    async (
      itemType: 'chapter' | 'lesson',
      item: EduChapterItem | EduLessonItem,
      status: 'completed' | 'needs_review' | 'in_progress',
      chapterId?: string
    ) => {
      if (!selectedBookDetail) return;
      setSelectedBookDetail((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          chapters: prev.chapters.map((ch) => {
            if (itemType === 'chapter' && ch._id === item._id) {
              return { ...ch, studyStatus: status };
            }
            if (itemType === 'lesson' && ch._id === chapterId) {
              return {
                ...ch,
                lessons: ch.lessons.map((ls) =>
                  ls._id === item._id ? { ...ls, studyStatus: status } : ls
                ),
              };
            }
            return ch;
          }),
        };
      });

      await eduContentService.recordStudyProgress({
        itemType,
        itemId: item._id,
        stableId: item.stableId,
        bookId: selectedBookDetail._id,
        chapterId,
        status,
      });
    },
    [selectedBookDetail]
  );

  const handleSaveToProfile = useCallback(async () => {
    if (!selectedLevelId || !selectedGradeId) return;
    const ok = await eduContentService.saveStudentEduSelection({
      eduLevelId: selectedLevelId,
      eduGradeId: selectedGradeId,
      eduFieldId: fields.length > 0 ? selectedFieldId || null : null,
      selectedBookIds: books.map((b) => b._id),
    });
    if (ok) {
      setProfileSavedBanner(true);
      setTimeout(() => setProfileSavedBanner(false), 3000);
    }
  }, [selectedLevelId, selectedGradeId, selectedFieldId, fields.length, books]);

  const handleOpenPlanner = useCallback(() => {
    navigation.navigate('PlannerWizard', {
      eduLevelId: selectedLevelId,
      eduGradeId: selectedGradeId,
      eduFieldId: fields.length > 0 ? selectedFieldId : undefined,
      numericGrade: activeGrade?.numericOrder,
      weakTopicQuery: searchQuery.trim() || selectedBookDetail?.title || undefined,
    });
  }, [
    navigation,
    selectedLevelId,
    selectedGradeId,
    selectedFieldId,
    fields.length,
    activeGrade,
    searchQuery,
    selectedBookDetail,
  ]);

  const renderFieldFilterBar = () => {
    if (fields.length === 0) return null;
    return (
      <View style={styles.fieldFilterWrapper}>
        <Text style={[styles.fieldFilterLabel, { color: colors.textSecondary }]}>انتخاب رشته:</Text>
        <FlatList
          horizontal
          inverted
          data={fields}
          keyExtractor={(fld) => fld._id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
          renderItem={({ item: fld }) => {
            const active = fld._id === selectedFieldId;
            return (
              <TouchableOpacity
                style={[
                  styles.fieldChip,
                  {
                    backgroundColor: active ? colors.info : colors.surface,
                    borderColor: active ? colors.info : colors.border,
                  },
                ]}
                onPress={() => setSelectedFieldId(fld._id)}
              >
                <GraduationCap size={14} color={active ? colors.textOnPrimary : colors.info} />
                <Text
                  style={[
                    styles.fieldChipText,
                    { color: active ? colors.textOnPrimary : colors.text },
                  ]}
                >
                  {fld.name}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>
    );
  };

  const renderResourceRowCard = (item: EduResourceItem, accent: string, bgAccent: string) => {
    const typeLabel =
      item.contentType === 'pdf'
        ? 'فایل PDF (پی‌دی‌اف‌خوان)'
        : item.contentType === 'video'
        ? 'ویدیو آموزشی'
        : item.contentType === 'text'
        ? 'محتوای متنی'
        : item.contentType === 'image'
        ? 'تصویر آموزشی'
        : 'لینک آموزشی';

    const TypeIcon =
      item.contentType === 'video'
        ? PlayCircle
        : item.contentType === 'text'
        ? StickyNote
        : item.contentType === 'link'
        ? ExternalLink
        : FileText;

    return (
      <TouchableOpacity
        key={item._id}
        style={[
          styles.resourceRowCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
        activeOpacity={0.8}
        onPress={() => handleOpenResourceItem(item)}
      >
        <View style={[styles.resourceIconCircle, { backgroundColor: bgAccent }]}>
          <TypeIcon size={22} color={accent} />
        </View>
        <View style={styles.resourceRowBody}>
          <Text style={[styles.resourceRowTitle, { color: colors.text }]} numberOfLines={2}>
            {item.title}
          </Text>
          {item.description ? (
            <Text
              style={[styles.resourceRowDesc, { color: colors.textSecondary }]}
              numberOfLines={2}
            >
              {item.description}
            </Text>
          ) : null}
          <View style={styles.resourceMetaRow}>
            <View style={[styles.miniPill, { backgroundColor: bgAccent }]}>
              <Text style={[styles.miniPillText, { color: accent }]}>{typeLabel}</Text>
            </View>
            {item.durationSeconds ? (
              <Text style={[styles.metaDurationText, { color: colors.textMuted }]}>
                {Math.floor(item.durationSeconds / 60)}:
                {String(item.durationSeconds % 60).padStart(2, '0')} دقیقه
              </Text>
            ) : null}
          </View>
        </View>
        <ChevronLeft size={18} color={colors.textMuted} />
      </TouchableOpacity>
    );
  };

  const renderBookOverview = () => {
    if (!selectedBookDetail) return null;
    const mainPdfs = selectedBookDetail.resources?.mainPdfs || [];
    const stepBySteps = selectedBookDetail.resources?.stepBySteps || [];
    const notes = selectedBookDetail.resources?.notes || [];
    const videos = selectedBookDetail.resources?.videos || [];
    const customSections = selectedBookDetail.customSections || [];
    const totalQuestions = selectedBookDetail.questionBankSummary?.totalQuestions ?? 0;

    return (
      <ScrollView
        style={styles.flexOne}
        contentContainerStyle={styles.detailScrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Book Hero Card */}
        <View
          style={[
            styles.bookHeroCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <EduAssetThumbnail
            image={selectedBookDetail.image}
            size={74}
            height={98}
            accentColor={colors.primary}
            bgColor={colors.primaryLight}
            borderRadius={14}
          />
          <View style={styles.heroTextCol}>
            <Text style={[styles.heroTitle, { color: colors.text }]} numberOfLines={2}>
              {selectedBookDetail.title}
            </Text>
            <Text style={[styles.heroSubTitle, { color: colors.textSecondary }]}>
              {activeLevel?.name} • {activeGrade?.name}
              {fields.length > 0 && activeField ? ` • رشته ${activeField.name}` : ''}
            </Text>
            <View style={styles.heroBadgesRow}>
              <View style={[styles.structureBadge, { backgroundColor: colors.infoLight }]}>
                <Text style={[styles.structureBadgeText, { color: colors.info }]}>
                  {selectedBookDetail.structure === 'lesson' ? 'ساختار درس‌محور' : 'ساختار فصل‌محور'}
                </Text>
              </View>
              <View style={[styles.structureBadge, { backgroundColor: colors.surfaceSubtle }]}>
                <Text style={[styles.structureBadgeText, { color: colors.textSecondary }]}>
                  {selectedBookDetail.chapters.length}{' '}
                  {selectedBookDetail.structure === 'lesson' ? 'درس' : 'فصل'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Primary 6 Core Sections Grid */}
        <Text style={[styles.sectionHeading, { color: colors.text }]}>امکانات و منابع آموزشی</Text>

        <View style={styles.sixGrid}>
          {/* 1. Main Textbook PDF */}
          <TouchableOpacity
            style={[
              styles.featureTile,
              {
                backgroundColor: colors.surface,
                borderColor: mainPdfs.length > 0 ? colors.primarySoft : colors.border,
              },
            ]}
            activeOpacity={0.82}
            onPress={() =>
              handleOpenPdfCollection(
                'کتاب اصلی درسی',
                mainPdfs,
                'فایل PDF کتاب اصلی هنوز در پنل ادمین بارگذاری نشده است.'
              )
            }
          >
            <View style={[styles.featureIconBox, { backgroundColor: colors.primaryLight }]}>
              <BookOpen size={24} color={colors.primary} />
            </View>
            <Text style={[styles.featureTileTitle, { color: colors.text }]}>کتاب اصلی</Text>
            <Text style={[styles.featureTileSub, { color: colors.textSecondary }]} numberOfLines={1}>
              {mainPdfs.length > 0 ? 'باز کردن PDF کتاب' : 'هنوز بارگذاری نشده'}
            </Text>
          </TouchableOpacity>

          {/* 2. Step-by-Step Guide PDF */}
          <TouchableOpacity
            style={[
              styles.featureTile,
              {
                backgroundColor: colors.surface,
                borderColor: stepBySteps.length > 0 ? colors.successLight : colors.border,
              },
            ]}
            activeOpacity={0.82}
            onPress={() =>
              handleOpenPdfCollection(
                'گام‌به‌گام کتاب',
                stepBySteps,
                'فایل گام‌به‌گام برای این کتاب هنوز در پنل ادمین ثبت نشده است.'
              )
            }
          >
            <View style={[styles.featureIconBox, { backgroundColor: colors.successLight }]}>
              <BookMarked size={24} color={colors.success} />
            </View>
            <Text style={[styles.featureTileTitle, { color: colors.text }]}>گام‌به‌گام</Text>
            <Text style={[styles.featureTileSub, { color: colors.textSecondary }]} numberOfLines={1}>
              {stepBySteps.length > 0 ? `${stepBySteps.length} فایل حل تمرین` : 'هنوز ثبت نشده'}
            </Text>
          </TouchableOpacity>

          {/* 3. Notes */}
          <TouchableOpacity
            style={[
              styles.featureTile,
              {
                backgroundColor: colors.surface,
                borderColor: notes.length > 0 ? colors.warningLight : colors.border,
              },
            ]}
            activeOpacity={0.82}
            onPress={() => setSubPanel('notes')}
          >
            <View style={[styles.featureIconBox, { backgroundColor: colors.warningLight }]}>
              <StickyNote size={24} color={colors.warning} />
            </View>
            <Text style={[styles.featureTileTitle, { color: colors.text }]}>جزوه‌ها</Text>
            <Text style={[styles.featureTileSub, { color: colors.textSecondary }]} numberOfLines={1}>
              {notes.length > 0 ? `${notes.length} جزوه مرتبط` : 'مشاهده لیست جزوه‌ها'}
            </Text>
          </TouchableOpacity>

          {/* 4. Educational Videos */}
          <TouchableOpacity
            style={[
              styles.featureTile,
              {
                backgroundColor: colors.surface,
                borderColor: videos.length > 0 ? colors.infoLight : colors.border,
              },
            ]}
            activeOpacity={0.82}
            onPress={() => setSubPanel('videos')}
          >
            <View style={[styles.featureIconBox, { backgroundColor: colors.infoLight }]}>
              <PlayCircle size={24} color={colors.info} />
            </View>
            <Text style={[styles.featureTileTitle, { color: colors.text }]}>ویدیو آموزشی</Text>
            <Text style={[styles.featureTileSub, { color: colors.textSecondary }]} numberOfLines={1}>
              {videos.length > 0 ? `${videos.length} ویدیو با توضیحات` : 'لیست ویدیوها'}
            </Text>
          </TouchableOpacity>

          {/* 5. Filtered Sample Questions */}
          <TouchableOpacity
            style={[
              styles.featureTile,
              {
                backgroundColor: colors.surface,
                borderColor: totalQuestions > 0 ? colors.dangerLight : colors.border,
              },
            ]}
            activeOpacity={0.82}
            onPress={() => {
              setQPage(1);
              setSubPanel('questions');
            }}
          >
            <View style={[styles.featureIconBox, { backgroundColor: colors.dangerLight }]}>
              <HelpCircle size={24} color={colors.danger} />
            </View>
            <Text style={[styles.featureTileTitle, { color: colors.text }]}>نمونه سوال</Text>
            <Text style={[styles.featureTileSub, { color: colors.textSecondary }]} numberOfLines={1}>
              {totalQuestions > 0 ? `${totalQuestions} سوال از بانک` : 'فیلتر نوع و سختی'}
            </Text>
          </TouchableOpacity>

          {/* 6. Book Chapters & Lessons Outline */}
          <TouchableOpacity
            style={[
              styles.featureTile,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            activeOpacity={0.82}
            onPress={() => setSubPanel('chapters')}
          >
            <View style={[styles.featureIconBox, { backgroundColor: colors.surfaceSubtle }]}>
              <ListChecks size={24} color={colors.textSecondary} />
            </View>
            <Text style={[styles.featureTileTitle, { color: colors.text }]}>سرفصل‌ها</Text>
            <Text style={[styles.featureTileSub, { color: colors.textSecondary }]} numberOfLines={1}>
              {selectedBookDetail.chapters.length}{' '}
              {selectedBookDetail.structure === 'lesson' ? 'درس' : 'فصل و درس'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Custom Sections defined dynamically by Admin (e.g. "کاربرد" for ابتدایی) */}
        <View style={styles.customHeaderRow}>
          <Text style={[styles.sectionHeading, { color: colors.text }]}>بخش‌های اختصاصی (کاستوم)</Text>
          <Sparkles size={16} color={colors.primary} />
        </View>

        {customSections.length === 0 ? (
          <View
            style={[
              styles.emptyInlineBox,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.emptyInlineText, { color: colors.textSecondary }]}>
              بخش اختصاصی (مانند «کاربرد») برای این کتاب یا پایه تعریف نشده است. مدیر می‌تواند از پنل ادمین بخش کاستوم اضافه کند.
            </Text>
          </View>
        ) : (
          <View style={styles.customSectionsList}>
            {customSections.map((sec) => (
              <TouchableOpacity
                key={sec._id}
                style={[
                  styles.customSectionCard,
                  { backgroundColor: colors.surface, borderColor: colors.primarySoft },
                ]}
                activeOpacity={0.82}
                onPress={() => {
                  setSelectedCustomSection(sec);
                  setSubPanel('custom');
                }}
              >
                <View style={[styles.customIconBox, { backgroundColor: colors.accentLight }]}>
                  <Sparkles size={20} color={colors.primaryDark} />
                </View>
                <View style={styles.resourceRowBody}>
                  <Text style={[styles.resourceRowTitle, { color: colors.text }]}>{sec.title}</Text>
                  <Text
                    style={[styles.resourceRowDesc, { color: colors.textSecondary }]}
                    numberOfLines={2}
                  >
                    {sec.description || `${sec.items.length} مطلب (PDF، ویدیو، متن یا لینک)`}
                  </Text>
                </View>
                <View style={[styles.miniPill, { backgroundColor: colors.primaryLight }]}>
                  <Text style={[styles.miniPillText, { color: colors.primaryDark }]}>
                    {sec.items.length} مورد
                  </Text>
                </View>
                <ChevronLeft size={18} color={colors.textMuted} />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    );
  };

  const renderNotesPanel = () => {
    const notes = selectedBookDetail?.resources?.notes || [];
    return (
      <ScrollView
        style={styles.flexOne}
        contentContainerStyle={styles.detailScrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionHeading, { color: colors.text }]}>
          جزوه‌های {selectedBookDetail?.title}
        </Text>
        {notes.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <StickyNote size={32} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>جزوه‌ای ثبت نشده است</Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              پس از بارگذاری جزوه‌های این کتاب در پنل ادمین، لیست کامل در اینجا نمایش داده می‌شود.
            </Text>
          </View>
        ) : (
          <View style={styles.listGap}>
            {notes.map((n) => renderResourceRowCard(n, colors.warning, colors.warningLight))}
          </View>
        )}
      </ScrollView>
    );
  };

  const renderVideosPanel = () => {
    const videos = selectedBookDetail?.resources?.videos || [];
    return (
      <ScrollView
        style={styles.flexOne}
        contentContainerStyle={styles.detailScrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionHeading, { color: colors.text }]}>
          ویدیوهای آموزشی {selectedBookDetail?.title}
        </Text>
        {videos.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <PlayCircle size={32} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>ویدیویی ثبت نشده است</Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              ویدیوهای بارگذاری‌شده یا لینک‌شده در پنل ادمین با توضیحات کامل در این بخش ظاهر می‌شوند.
            </Text>
          </View>
        ) : (
          <View style={styles.listGap}>
            {videos.map((v) => renderResourceRowCard(v, colors.info, colors.infoLight))}
          </View>
        )}
      </ScrollView>
    );
  };

  const renderCustomPanel = () => {
    const section = selectedCustomSection;
    if (!section) return null;
    return (
      <ScrollView
        style={styles.flexOne}
        contentContainerStyle={styles.detailScrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.customBannerBox,
            { backgroundColor: colors.primaryLight, borderColor: colors.primarySoft },
          ]}
        >
          <Text style={[styles.sectionHeading, { color: colors.primaryDark }]}>{section.title}</Text>
          {section.description ? (
            <Text style={[styles.customBannerDesc, { color: colors.textSecondary }]}>
              {section.description}
            </Text>
          ) : null}
        </View>

        {section.items.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Sparkles size={32} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>مطلبی در این بخش نیست</Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              مدیر می‌تواند فایل PDF، ویدیو، متن یا تصویر به این بخش اضافه کند.
            </Text>
          </View>
        ) : (
          <View style={styles.listGap}>
            {section.items.map((item) =>
              renderResourceRowCard(item, colors.primaryDark, colors.accentLight)
            )}
          </View>
        )}
      </ScrollView>
    );
  };

  const renderQuestionsPanel = () => {
    const availableTypes = questionsData?.availableTypes || [];
    const availableDifficulties = questionsData?.availableDifficulties || [];
    const items = questionsData?.items || [];

    return (
      <View style={styles.flexOne}>
        {/* Filters Header */}
        <View
          style={[
            styles.questionFiltersBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.searchInputBox,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Search size={17} color={colors.textMuted} />
            <TextInput
              value={qSearchText}
              onChangeText={(txt) => {
                setQSearchText(txt);
                setQPage(1);
              }}
              placeholder="جستجو در متن نمونه سوالات..."
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
              textAlign="right"
            />
            {qSearchText.length > 0 && (
              <TouchableOpacity
                onPress={() => {
                  setQSearchText('');
                  setQPage(1);
                }}
              >
                <X size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          {availableTypes.length > 0 && (
            <FlatList
              horizontal
              inverted
              data={['', ...availableTypes]}
              keyExtractor={(item) => item || 'all-types'}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}
              renderItem={({ item: t }) => {
                const active = qTypeFilter === t;
                return (
                  <TouchableOpacity
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => {
                      setQTypeFilter(t ? (active ? '' : t) : '');
                      setQPage(1);
                    }}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? colors.textOnPrimary : colors.textSecondary },
                      ]}
                    >
                      {t || 'همه انواع'}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          )}

          {availableDifficulties.length > 0 && (
            <FlatList
              horizontal
              inverted
              data={['', ...availableDifficulties]}
              keyExtractor={(item) => item || 'all-diff'}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}
              renderItem={({ item: d }) => {
                const active = qDifficultyFilter === d;
                return (
                  <TouchableOpacity
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active ? colors.info : colors.surfaceSubtle,
                        borderColor: active ? colors.info : colors.border,
                      },
                    ]}
                    onPress={() => {
                      setQDifficultyFilter(d ? (active ? '' : d) : '');
                      setQPage(1);
                    }}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        { color: active ? colors.textOnPrimary : colors.textSecondary },
                      ]}
                    >
                      {d || 'همه سطوح سختی'}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          )}

          {questionsData && (
            <Text style={[styles.questionStatsText, { color: colors.textSecondary }]}>
              مجموع سوالات منطبق: {questionsData.total} • صفحه {questionsData.page} از{' '}
              {questionsData.totalPages}
            </Text>
          )}
        </View>

        {loadingQuestions ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => item._id}
            contentContainerStyle={styles.detailScrollContent}
            renderItem={({ item, index }) => (
              <QuestionCardItem
                item={item}
                index={(qPage - 1) * 15 + index}
                colors={colors}
              />
            )}
            ListEmptyComponent={
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <HelpCircle size={32} color={colors.textMuted} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  نمونه سوالی یافت نشد
                </Text>
                <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                  ممکن است فیلتر انتخابی نتیجه‌ای نداشته باشد یا این کتاب هنوز به بانک سوال متصل نشده باشد.
                </Text>
              </View>
            }
            ListFooterComponent={
              questionsData && questionsData.totalPages > 1 ? (
                <View style={styles.paginationRow}>
                  <TouchableOpacity
                    style={[
                      styles.pageBtn,
                      {
                        backgroundColor: qPage > 1 ? colors.surface : colors.surfaceSubtle,
                        borderColor: colors.border,
                      },
                    ]}
                    disabled={qPage <= 1}
                    onPress={() => setQPage((p) => Math.max(1, p - 1))}
                  >
                    <Text style={[styles.pageBtnText, { color: colors.text }]}>صفحه قبل</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.pageBtn,
                      {
                        backgroundColor:
                          qPage < questionsData.totalPages ? colors.surface : colors.surfaceSubtle,
                        borderColor: colors.border,
                      },
                    ]}
                    disabled={qPage >= questionsData.totalPages}
                    onPress={() => setQPage((p) => p + 1)}
                  >
                    <Text style={[styles.pageBtnText, { color: colors.text }]}>صفحه بعد</Text>
                  </TouchableOpacity>
                </View>
              ) : undefined
            }
          />
        )}
      </View>
    );
  };

  const renderChaptersPanel = () => {
    if (!selectedBookDetail) return null;
    return (
      <ScrollView
        style={styles.flexOne}
        contentContainerStyle={styles.detailScrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.chaptersList}>
          {selectedBookDetail.chapters.map((chapter) => {
            const expanded = !!expandedChapterIds[chapter._id];
            const isLessonOnly = selectedBookDetail.structure === 'lesson';
            return (
              <View
                key={chapter._id}
                style={[
                  styles.chapterCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <TouchableOpacity
                  style={styles.chapterHeaderBtn}
                  onPress={() => handleToggleChapter(chapter._id)}
                  activeOpacity={0.75}
                >
                  <View style={styles.chapterTitleWrap}>
                    <Layers size={18} color={colors.primary} />
                    <Text style={[styles.chapterTitle, { color: colors.text }]}>
                      {chapter.title}
                    </Text>
                  </View>
                  {!isLessonOnly && (
                    <View style={styles.chapterChevronWrap}>
                      <Text style={[styles.lessonCountText, { color: colors.textMuted }]}>
                        {chapter.lessons.length > 0 ? `${chapter.lessons.length} درس` : 'بدون زیر‌درس'}
                      </Text>
                      {expanded ? (
                        <ChevronUp size={18} color={colors.textSecondary} />
                      ) : (
                        <ChevronDown size={18} color={colors.textSecondary} />
                      )}
                    </View>
                  )}
                </TouchableOpacity>

                {Array.isArray(chapter.keywords) && chapter.keywords.length > 0 && (
                  <View style={styles.chapterKeywords}>
                    <Tag size={12} color={colors.textMuted} />
                    <Text style={[styles.chapterKeywordText, { color: colors.textSecondary }]}>
                      {chapter.keywords.join(' • ')}
                    </Text>
                  </View>
                )}

                <View style={styles.statusActionsRow}>
                  <TouchableOpacity
                    style={[
                      styles.statusPillBtn,
                      {
                        backgroundColor:
                          chapter.studyStatus === 'completed'
                            ? colors.successLight
                            : colors.surfaceSubtle,
                        borderColor:
                          chapter.studyStatus === 'completed' ? colors.success : colors.border,
                      },
                    ]}
                    onPress={() => handleMarkStatus('chapter', chapter, 'completed')}
                  >
                    <CheckCircle2
                      size={14}
                      color={
                        chapter.studyStatus === 'completed' ? colors.success : colors.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.statusPillText,
                        {
                          color:
                            chapter.studyStatus === 'completed'
                              ? colors.success
                              : colors.textSecondary,
                        },
                      ]}
                    >
                      مرور شد
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.statusPillBtn,
                      {
                        backgroundColor:
                          chapter.studyStatus === 'needs_review'
                            ? colors.warningLight
                            : colors.surfaceSubtle,
                        borderColor:
                          chapter.studyStatus === 'needs_review' ? colors.warning : colors.border,
                      },
                    ]}
                    onPress={() => handleMarkStatus('chapter', chapter, 'needs_review')}
                  >
                    <RotateCcw
                      size={14}
                      color={
                        chapter.studyStatus === 'needs_review'
                          ? colors.warning
                          : colors.textSecondary
                      }
                    />
                    <Text
                      style={[
                        styles.statusPillText,
                        {
                          color:
                            chapter.studyStatus === 'needs_review'
                              ? colors.warning
                              : colors.textSecondary,
                        },
                      ]}
                    >
                      نیاز به مرور
                    </Text>
                  </TouchableOpacity>
                </View>

                {!isLessonOnly && expanded && chapter.lessons.length > 0 && (
                  <View style={[styles.lessonsContainer, { borderTopColor: colors.border }]}>
                    {chapter.lessons.map((lesson) => (
                      <View
                        key={lesson._id}
                        style={[styles.lessonRow, { borderBottomColor: colors.surfaceSubtle }]}
                      >
                        <Text style={[styles.lessonTitle, { color: colors.text }]}>
                          • {lesson.title}
                        </Text>
                        <TouchableOpacity
                          style={[
                            styles.miniStatusBtn,
                            {
                              backgroundColor:
                                lesson.studyStatus === 'completed'
                                  ? colors.successLight
                                  : colors.surfaceSubtle,
                            },
                          ]}
                          onPress={() =>
                            handleMarkStatus('lesson', lesson, 'completed', chapter._id)
                          }
                        >
                          <CheckCircle2
                            size={14}
                            color={
                              lesson.studyStatus === 'completed'
                                ? colors.success
                                : colors.textMuted
                            }
                          />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    );
  };

  const headerTitle =
    stage === 'book_detail' && selectedBookDetail
      ? subPanel === 'notes'
        ? 'جزوه‌های کتاب'
        : subPanel === 'videos'
        ? 'ویدیوهای آموزشی'
        : subPanel === 'questions'
        ? 'نمونه سوالات کتاب'
        : subPanel === 'custom'
        ? selectedCustomSection?.title || 'بخش اختصاصی'
        : subPanel === 'chapters'
        ? 'سرفصل‌ها و دروس'
        : selectedBookDetail.title
      : stage === 'books'
      ? `کتاب‌های ${activeGrade?.name || 'پایه'}`
      : `پایه‌های ${activeLevel?.name || 'دوره'}`;

  const headerSubtitle =
    stage === 'book_detail' && selectedBookDetail
      ? `${activeGrade?.name || ''} • ${selectedBookDetail.title}`
      : stage === 'books'
      ? `${activeLevel?.name || ''}${activeField ? ` • رشته ${activeField.name}` : ''}`
      : 'ابتدا پایه تحصیلی خود را انتخاب کنید';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Top Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: colors.surfaceSubtle }]}
          onPress={handleBack}
        >
          <ArrowRight size={20} color={colors.text} />
        </TouchableOpacity>

        <View style={styles.headerTextCol}>
          <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {headerTitle}
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]} numberOfLines={1}>
            {headerSubtitle}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.plannerQuickBtn, { backgroundColor: colors.primaryLight }]}
          onPress={handleOpenPlanner}
        >
          <Calendar size={16} color={colors.primary} />
          <Text style={[styles.plannerQuickText, { color: colors.primary }]}>برنامه</Text>
        </TouchableOpacity>
      </View>

      {profileSavedBanner && (
        <View style={[styles.toastBanner, { backgroundColor: colors.successLight }]}>
          <CheckCircle2 size={16} color={colors.success} />
          <Text style={[styles.toastText, { color: colors.success }]}>
            مقطع، پایه و کتاب‌ها با پروفایل شما همگام شدند.
          </Text>
        </View>
      )}

      {errorMsg && (
        <View style={[styles.toastBanner, { backgroundColor: colors.dangerLight }]}>
          <AlertCircle size={16} color={colors.danger} />
          <Text style={[styles.toastText, { color: colors.danger }]}>{errorMsg}</Text>
          <TouchableOpacity onPress={() => setErrorMsg(null)}>
            <X size={16} color={colors.danger} />
          </TouchableOpacity>
        </View>
      )}

      {/* STAGE 1: GRADES GRID (Course Switcher + Optional Field Strip + Grade Image Cards) */}
      {stage === 'grades' && (
        <View style={styles.flexOne}>
          {/* Level / Course Tabs */}
          {levels.length > 0 && (
            <View style={styles.levelStripWrap}>
              <FlatList
                horizontal
                inverted
                data={levels}
                keyExtractor={(lvl) => lvl._id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
                renderItem={({ item: lvl }) => {
                  const active = lvl._id === selectedLevelId;
                  return (
                    <TouchableOpacity
                      style={[
                        styles.levelChip,
                        {
                          backgroundColor: active ? colors.primary : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                      onPress={() => handleSelectLevel(lvl._id)}
                    >
                      <Text
                        style={[
                          styles.levelChipText,
                          { color: active ? colors.textOnPrimary : colors.text },
                        ]}
                      >
                        {lvl.name}
                      </Text>
                    </TouchableOpacity>
                  );
                }}
              />
            </View>
          )}

          {/* Top Field Filter when current Course has Fields (e.g. متوسطه دوم) */}
          {renderFieldFilterBar()}

          {loadingLevels || loadingGrades ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <FlatList
              data={grades}
              keyExtractor={(item) => item._id}
              numColumns={2}
              columnWrapperStyle={styles.gradeGridRow}
              contentContainerStyle={styles.gradeGridContent}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => (
                <GradeGridCard grade={item} colors={colors} onPress={handleSelectGrade} />
              )}
              ListEmptyComponent={
                <View style={styles.centerBox}>
                  <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                    پایه‌ای برای این دوره یافت نشد.
                  </Text>
                </View>
              }
            />
          )}
        </View>
      )}

      {/* STAGE 2: BOOKS LIST FOR SELECTED GRADE (+ Top Field Filter + Cover Images) */}
      {stage === 'books' && (
        <View style={styles.flexOne}>
          {renderFieldFilterBar()}

          <View style={styles.searchSection}>
            <View
              style={[
                styles.searchInputBox,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Search size={18} color={colors.textMuted} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="جستجوی کتاب یا موضوع (مثلاً معادله، کسر...)"
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
                textAlign="right"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <X size={16} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          <View style={styles.booksMetaRow}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              کتاب‌های درسی ({filteredBooks.length})
            </Text>
            <TouchableOpacity
              style={[styles.syncProfilePill, { backgroundColor: colors.surfaceSubtle }]}
              onPress={handleSaveToProfile}
            >
              <Text style={[styles.syncProfileText, { color: colors.primary }]}>ثبت در پروفایل</Text>
            </TouchableOpacity>
          </View>

          {loadingBooks || loadingDetail ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <FlatList
              data={filteredBooks}
              keyExtractor={(item) => item._id}
              contentContainerStyle={styles.booksListContent}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => (
                <BookCardItem book={item} colors={colors} onPress={handleOpenBook} />
              )}
              ListFooterComponent={
                searchQuery.trim().length >= 2 && (searchingKeywords || searchHits.length > 0) ? (
                  <View style={styles.hitsContainer}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>
                      نتایج سرفصل‌ها و کلمات کلیدی
                    </Text>
                    {searchingKeywords ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : (
                      searchHits.slice(0, 12).map((hit) => (
                        <TouchableOpacity
                          key={`${hit.itemType}_${hit._id}`}
                          style={[
                            styles.hitRow,
                            { backgroundColor: colors.surface, borderColor: colors.border },
                          ]}
                          onPress={() => handleOpenBook({ _id: hit.bookId })}
                        >
                          <View style={styles.hitTextCol}>
                            <Text style={[styles.hitTitle, { color: colors.text }]}>
                              {hit.title}
                            </Text>
                            <Text style={[styles.hitSub, { color: colors.textSecondary }]}>
                              {hit.bookTitle}
                            </Text>
                          </View>
                          <ChevronLeft size={16} color={colors.textMuted} />
                        </TouchableOpacity>
                      ))
                    )}
                  </View>
                ) : undefined
              }
              ListEmptyComponent={
                <View style={styles.centerBox}>
                  <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                    کتابی در این فیلتر یافت نشد.
                  </Text>
                </View>
              }
            />
          )}
        </View>
      )}

      {/* STAGE 3: BOOK DETAIL & 6 CORE SECTIONS */}
      {stage === 'book_detail' && selectedBookDetail && (
        <View style={styles.flexOne}>
          {subPanel === 'overview' && renderBookOverview()}
          {subPanel === 'notes' && renderNotesPanel()}
          {subPanel === 'videos' && renderVideosPanel()}
          {subPanel === 'questions' && renderQuestionsPanel()}
          {subPanel === 'custom' && renderCustomPanel()}
          {subPanel === 'chapters' && renderChaptersPanel()}
        </View>
      )}

      {/* PDF Multi-File Picker Modal */}
      <Modal
        visible={Boolean(pdfPickerState)}
        transparent
        animationType="fade"
        onRequestClose={() => setPdfPickerState(null)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.text }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {pdfPickerState?.title}
              </Text>
              <TouchableOpacity onPress={() => setPdfPickerState(null)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBodyScroll}>
              {(pdfPickerState?.items || []).map((item) => (
                <TouchableOpacity
                  key={item._id}
                  style={[
                    styles.modalPickRow,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                  ]}
                  onPress={() => openPdfInNativeReader(item)}
                >
                  <FileText size={18} color={colors.primary} />
                  <Text style={[styles.modalPickText, { color: colors.text }]}>{item.title}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Text Content Modal (for text notes or custom text items) */}
      <Modal
        visible={Boolean(activeTextItem)}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveTextItem(null)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.text }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {activeTextItem?.title}
              </Text>
              <TouchableOpacity onPress={() => setActiveTextItem(null)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBodyScroll}>
              {activeTextItem?.description ? (
                <Text style={[styles.modalSubDesc, { color: colors.textSecondary }]}>
                  {activeTextItem.description}
                </Text>
              ) : null}
              <Text style={[styles.modalArticleText, { color: colors.text }]}>
                {activeTextItem?.textContent || 'متنی ثبت نشده است.'}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Image Preview Modal */}
      <Modal
        visible={Boolean(activeImageItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveImageItem(null)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.text }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {activeImageItem?.title}
              </Text>
              <TouchableOpacity onPress={() => setActiveImageItem(null)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            {activeImageItem?.fileUrl && (
              <Image
                source={{ uri: resolveEduMediaUrl(activeImageItem.fileUrl) || undefined }}
                style={styles.modalImagePreview}
                resizeMode="contain"
              />
            )}
            {activeImageItem?.description ? (
              <Text style={[styles.modalSubDesc, { color: colors.textSecondary }]}>
                {activeImageItem.description}
              </Text>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Native Kotlin Video Player Modal */}
      <Modal
        visible={Boolean(activeVideoItem)}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveVideoItem(null)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.text }]}>
          <View
            style={[
              styles.videoModalCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]} numberOfLines={1}>
                {activeVideoItem?.title}
              </Text>
              <TouchableOpacity onPress={() => setActiveVideoItem(null)}>
                <X size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={[styles.videoFrame, { backgroundColor: colors.shadow }]}>
              <KitayarVideo
                ref={videoRef}
                src={resolveEduMediaUrl(activeVideoItem?.fileUrl) || ''}
                paused={videoPaused}
                style={styles.videoNativeView}
                onProgress={(evt: any) => {
                  const sec = Math.floor(evt?.nativeEvent?.position ?? evt?.currentTime ?? 0);
                  if (Number.isFinite(sec) && sec > 0) {
                    const mins = Math.floor(sec / 60);
                    const rem = sec % 60;
                    setVideoProgressText(`${mins}:${String(rem).padStart(2, '0')}`);
                  }
                }}
              />
            </View>

            <View style={styles.videoControlsRow}>
              <TouchableOpacity
                style={[styles.videoControlBtn, { backgroundColor: colors.primary }]}
                onPress={() => setVideoPaused((p) => !p)}
              >
                {videoPaused ? (
                  <Play size={16} color={colors.textOnPrimary} />
                ) : (
                  <Pause size={16} color={colors.textOnPrimary} />
                )}
                <Text style={[styles.videoControlBtnText, { color: colors.textOnPrimary }]}>
                  {videoPaused ? 'ادامه پخش' : 'توقف موقت'}
                </Text>
              </TouchableOpacity>
              {videoProgressText ? (
                <Text style={[styles.metaDurationText, { color: colors.textSecondary }]}>
                  زمان فعلی: {videoProgressText}
                </Text>
              ) : null}
            </View>

            {activeVideoItem?.description ? (
              <Text style={[styles.modalSubDesc, { color: colors.textSecondary }]}>
                {activeVideoItem.description}
              </Text>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  flexOne: { flex: 1 },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    lineHeight: 24,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'center',
  },
  plannerQuickBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9999,
    gap: 5,
  },
  plannerQuickText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
  },
  toastBanner: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
  },
  toastText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    flex: 1,
    textAlign: 'right',
  },
  levelStripWrap: {
    paddingTop: 12,
    paddingBottom: 4,
  },
  chipsScroll: {
    paddingHorizontal: 14,
    gap: 8,
    alignItems: 'center',
  },
  levelChip: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  levelChipText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13,
  },
  fieldFilterWrapper: {
    paddingTop: 10,
    paddingBottom: 6,
    gap: 6,
  },
  fieldFilterLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    paddingHorizontal: 14,
    textAlign: 'right',
  },
  fieldChip: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 6,
  },
  fieldChipText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
  },
  gradeGridContent: {
    padding: 14,
    gap: 12,
  },
  gradeGridRow: {
    flexDirection: 'row-reverse',
    gap: 12,
    justifyContent: 'space-between',
  },
  gradeCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    alignItems: 'center',
    gap: 10,
    elevation: 1,
    shadowColor: '#0f172a',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  gradeImageWrap: {
    padding: 10,
    borderRadius: 20,
  },
  gradeCardTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    lineHeight: 24,
    textAlign: 'center',
  },
  gradeCountPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
  },
  gradeCountText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  searchSection: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 6,
  },
  searchInputBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    textAlign: 'right',
  },
  booksMetaRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  sectionTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
    textAlign: 'right',
  },
  syncProfilePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  syncProfileText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
  },
  booksListContent: {
    paddingHorizontal: 14,
    paddingBottom: 28,
    gap: 10,
  },
  bookCard: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 20,
    padding: 12,
    gap: 12,
    elevation: 1,
    shadowColor: '#0f172a',
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  thumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbFrame: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  bookCardBody: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 5,
  },
  bookTitleRow: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    width: '100%',
  },
  bookTitle: {
    flex: 1,
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'right',
  },
  structureBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  structureBadgeText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 10,
  },
  bookStatsRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  bookStatText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  resourceBadgeRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 2,
  },
  miniPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  miniPillText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  detailScrollContent: {
    padding: 14,
    paddingBottom: 32,
    gap: 12,
  },
  bookHeroCard: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    gap: 14,
  },
  heroTextCol: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 5,
  },
  heroTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 16,
    lineHeight: 26,
    textAlign: 'right',
  },
  heroSubTitle: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'right',
  },
  heroBadgesRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  sectionHeading: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    lineHeight: 24,
    textAlign: 'right',
  },
  sixGrid: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  featureTile: {
    width: '48%',
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    alignItems: 'flex-end',
    gap: 8,
  },
  featureIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTileTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'right',
  },
  featureTileSub: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  customHeaderRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  customSectionsList: {
    gap: 10,
  },
  customSectionCard: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 12,
  },
  customIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyInlineBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  emptyInlineText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'right',
  },
  listGap: {
    gap: 10,
  },
  resourceRowCard: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 12,
  },
  resourceIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resourceRowBody: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 4,
  },
  resourceRowTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'right',
  },
  resourceRowDesc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'right',
  },
  resourceMetaRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  metaDurationText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  customBannerBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  customBannerDesc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'right',
  },
  questionFiltersBox: {
    borderBottomWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  filterChipsRow: {
    gap: 6,
    alignItems: 'center',
  },
  filterChip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  filterChipText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
  },
  questionStatsText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  questionCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    gap: 10,
  },
  questionHeaderRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  questionIndexText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  questionTagRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    gap: 6,
  },
  questionBodyText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 14,
    lineHeight: 24,
    textAlign: 'right',
  },
  questionImage: {
    width: '100%',
    height: 160,
    borderRadius: 12,
  },
  optionsList: {
    gap: 6,
  },
  optionRow: {
    flexDirection: 'row-reverse',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  optionNum: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  optionText: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'right',
  },
  answerToggleBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 8,
    gap: 6,
  },
  answerToggleText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
  },
  answerBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  answerKeyText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13,
    textAlign: 'right',
  },
  answerBodyText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'right',
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  pageBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  pageBtnText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
  },
  chaptersList: {
    gap: 10,
  },
  chapterCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  chapterHeaderBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chapterTitleWrap: {
    flex: 1,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
  },
  chapterTitle: {
    flex: 1,
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13,
    lineHeight: 21,
    textAlign: 'right',
  },
  chapterChevronWrap: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
  },
  lessonCountText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
  },
  chapterKeywords: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
  },
  chapterKeywordText: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11,
    textAlign: 'right',
  },
  statusActionsRow: {
    flexDirection: 'row-reverse',
    gap: 8,
  },
  statusPillBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 5,
  },
  statusPillText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11,
  },
  lessonsContainer: {
    borderTopWidth: 1,
    paddingTop: 8,
    gap: 6,
  },
  lessonRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderBottomWidth: 1,
    gap: 8,
  },
  lessonTitle: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'right',
  },
  miniStatusBtn: {
    padding: 6,
    borderRadius: 8,
  },
  hitsContainer: {
    marginTop: 14,
    gap: 8,
  },
  hitRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  hitTextCol: {
    flex: 1,
    alignItems: 'flex-end',
    gap: 2,
  },
  hitTitle: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13,
    textAlign: 'right',
  },
  hitSub: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11,
    textAlign: 'right',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 14,
    textAlign: 'center',
  },
  emptySub: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    opacity: 0.96,
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    maxHeight: '82%',
    gap: 12,
  },
  videoModalCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  modalTitle: {
    flex: 1,
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    textAlign: 'right',
  },
  modalBodyScroll: {
    maxHeight: 400,
  },
  modalPickRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    gap: 10,
  },
  modalPickText: {
    flex: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13,
    textAlign: 'right',
  },
  modalSubDesc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    lineHeight: 20,
    textAlign: 'right',
    marginBottom: 8,
  },
  modalArticleText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 14,
    lineHeight: 26,
    textAlign: 'right',
  },
  modalImagePreview: {
    width: '100%',
    height: 260,
    borderRadius: 12,
  },
  videoFrame: {
    width: '100%',
    height: 220,
    borderRadius: 14,
    overflow: 'hidden',
  },
  videoNativeView: {
    width: '100%',
    height: '100%',
  },
  videoControlsRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  videoControlBtn: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  videoControlBtnText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
  },
});
