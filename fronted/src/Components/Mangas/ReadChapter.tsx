

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams, useSearchParams } from "../../navigation";
import {
  getMangaDetails,
  getMangaProviderChapterList,
  type MangaCategory,
} from "../../api/manga.api";
import type {
  MangaChapter,
  MangaChapterProviderName,
} from "../../interfaces/manga.interface";
import { useMangaStore } from "../../store/useManga.store";
import { ReaderPageSkeleton } from "../Commun/LoadingSkeleton";

interface ChapterOption {
  id: string;
  title: string;
  label: string;
  number?: number | null;
  order?: number;
  provider?: MangaChapterProviderName;
  mangaId?: string;
  token?: string;
}

const mangaChapterProviders: MangaChapterProviderName[] = [
  "mangadex",
  "allmanga",
  "atsu",
  "mangapill",
  "flamecomics",
];

function isMangaChapterProvider(
  value: string,
): value is MangaChapterProviderName {
  return mangaChapterProviders.some((provider) => provider === value);
}

function translationMatchesLanguage(
  language: string | undefined,
  selectedLanguage: string,
) {
  const value = language?.trim().toLowerCase() ?? "";
  return selectedLanguage === "es"
    ? value === "es" ||
        value.startsWith("es-") ||
        value.includes("spanish") ||
        value.includes("español")
    : value === "en" || value.startsWith("en-") || value.includes("english");
}

const mangaCategories: readonly MangaCategory[] = [
  "manga",
  "manhwa",
  "manhua",
  "comics",
];

function preferredTranslation(
  translations: MangaChapter["translations"],
  language: string,
) {
  const exact = translations.find((translation) =>
    translationMatchesLanguage(translation.language, language),
  );
  if (exact) return exact;
  return [...translations].sort((first, second) => {
    const firstDate = first.date ? new Date(first.date).getTime() : Number.NaN;
    const secondDate = second.date ? new Date(second.date).getTime() : Number.NaN;
    if (Number.isNaN(firstDate)) return Number.isNaN(secondDate) ? 0 : 1;
    if (Number.isNaN(secondDate)) return -1;
    return secondDate - firstDate;
  })[0];
}

function ReadChapter() {
  const { t, i18n } = useTranslation();
  const { nombre, id, chapter } = useParams<{
    nombre: string;
    id: string;
    chapter: string;
  }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const loadChapter = useMangaStore((state) => state.loadChapter);
  const requestedProvider = searchParams.get("provider");
  const chapterProvider =
    requestedProvider === null
      ? "mangadex"
      : isMangaChapterProvider(requestedProvider)
        ? requestedProvider
        : null;
  const sourceMangaId = searchParams.get("mangaId");
  const sourceToken = searchParams.get("token") ?? undefined;
  const sourceLanguage = searchParams.get("lang") ?? undefined;
  const requestedReturnTo = searchParams.get("returnTo");
  const returnTo =
    requestedReturnTo &&
    /^\/(?:novelas|webtoons)\/[^/?#]+$/.test(requestedReturnTo)
      ? requestedReturnTo
      : null;
  const selectedChapter = useMangaStore((state) => state.selectedChapter);
  const loading = useMangaStore((state) => state.loading);
  const error = useMangaStore((state) => state.error);
  const requestedCategory = searchParams.get("type");
  const category =
    requestedCategory === "adult"
      ? "adult"
      : mangaCategories.find(
            (mangaCategory) => mangaCategory === requestedCategory,
          ) ?? "manga";
  const requestedChapterPage = Number(searchParams.get("chaptersPage") ?? "1");
  const chapterPage =
    Number.isInteger(requestedChapterPage) && requestedChapterPage > 0
      ? requestedChapterPage
      : 1;
  const requestedReaderLanguage =
    searchParams.get("lang") ??
    (selectedChapter?.chapter_language?.toLowerCase().startsWith("es")
      ? "es"
      : selectedChapter?.chapter_language
        ? "en"
        : i18n.resolvedLanguage ?? "en");
  const readerLanguage = requestedReaderLanguage.toLowerCase().startsWith("es")
    ? "es"
    : "en";
  const [chapterList, setChapterList] = useState<MangaChapter[]>([]);
  const [chapterPageCount, setChapterPageCount] = useState(1);
  const [chapterListError, setChapterListError] = useState<string | null>(null);
  const [verifiedContent, setVerifiedContent] = useState<{
    titleId: string;
    category: string;
    title: string;
    status: "allowed" | "restricted";
  } | null>(null);
  const [languageNotice, setLanguageNotice] = useState<string | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState<string | null>(null);
  const readerRef = useRef<HTMLElement | null>(null);
  const verification =
    selectedChapter &&
    verifiedContent &&
    verifiedContent.titleId === selectedChapter.title_id &&
    verifiedContent.category === category
      ? verifiedContent
      : null;
  const contentStatus = verification?.status ?? "checking";
  const contentTitle = verification?.title ?? nombre ?? "";

  useEffect(() => {
    const updateScrollTopVisibility = () => {
      setShowScrollTop(window.scrollY > 320);
    };

    updateScrollTopVisibility();
    window.addEventListener("scroll", updateScrollTopVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollTopVisibility);
  }, []);

  useEffect(() => {
    const updateFullscreen = () => {
      setIsFullscreen(document.fullscreenElement === readerRef.current);
    };
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);

  useEffect(() => {
    if (!id || !chapterProvider) return;
    const chapterId = decodeURIComponent(id);
    const source =
      chapterProvider !== "mangadex" && sourceMangaId
        ? {
            provider: chapterProvider,
            mangaId: sourceMangaId,
            chapterId,
            token: sourceToken,
            language: sourceLanguage,
          }
        : undefined;
    void loadChapter(chapterId, source, nombre);
  }, [
    chapterProvider,
    id,
    loadChapter,
    nombre,
    sourceLanguage,
    sourceMangaId,
    sourceToken,
  ]);

  useEffect(() => {
    const selectedMangaId = selectedChapter?.title_id;
    if (selectedMangaId === undefined) return;
    const mangaId: string = selectedMangaId;

    let active = true;

    async function loadChapterList() {
      try {
        if (!chapterProvider) {
          setVerifiedContent({
            titleId: mangaId,
            category,
            title: nombre ?? "",
            status: "restricted",
          });
          setChapterListError(t("chapterNotFound"));
          return;
        }
        if (chapterProvider !== "mangadex") {
          if (!sourceMangaId || category === "adult") {
            setVerifiedContent({
              titleId: mangaId,
              category,
              title: nombre ?? "",
              status: "restricted",
            });
            setChapterListError(t("adultContentRestricted"));
            return;
          }
          const chapters = await getMangaProviderChapterList(
            chapterProvider,
            sourceMangaId,
          );
          if (active) {
            setVerifiedContent({
              titleId: mangaId,
              category,
              title: nombre ?? "",
              status: "allowed",
            });
            setChapterList(chapters);
            setChapterPageCount(1);
            setChapterListError(null);
            setLanguageNotice(null);
          }
          return;
        }
        const manga = await getMangaDetails(
          mangaId,
          "all",
          chapterPage,
          30,
          category === "adult",
        );
        if (active) {
          const isAllowed =
            category === "adult"
              ? manga.is18plus === true
              : manga.is18plus !== true;
          setVerifiedContent({
            titleId: mangaId,
            category,
            title: manga.title,
            status: isAllowed ? "allowed" : "restricted",
          });
          if (!isAllowed) {
            setChapterList([]);
            setChapterListError(
              manga.is18plus === true
                ? t("adultContentRestricted")
                : t("notAdultContent"),
            );
            return;
          }
          setChapterList(manga.chapters.all_chapters);
          setChapterPageCount(manga.chapters.total_pages ?? 1);
          setChapterListError(null);
          setLanguageNotice(null);
        }
      } catch {
        if (active) {
          setVerifiedContent({
            titleId: mangaId,
            category,
            title: nombre ?? "",
            status: "restricted",
          });
          setChapterListError(t("catalogUnavailable"));
        }
      }
    }

    void loadChapterList();

    return () => {
      active = false;
    };
  }, [
    chapterPage,
    category,
    nombre,
    selectedChapter?.title_id,
    chapterProvider,
    sourceMangaId,
    t,
  ]);

  if (!id) return <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]"><p role="alert">{t("chapterNotFound")}</p></main>;
  if (!chapterProvider) {
    return <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]"><p role="alert">{t("chapterNotFound")}</p></main>;
  }
  if (loading) return <main className="page-shell chapter-reader [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700] [width:min(100%_-_2rem,_1100px)] [margin:0_auto] [padding:1.5rem_0_3rem] [&:fullscreen]:[width:100%] [&:fullscreen]:[max-width:none] [&:fullscreen]:[height:100dvh] [&:fullscreen]:[margin:0] [&:fullscreen]:[overflow-x:hidden] [&:fullscreen]:[overflow-y:auto] [&:fullscreen]:[overscroll-behavior-y:contain] [&:fullscreen]:[padding:1rem_clamp(1rem,_3vw,_2rem)_3rem] [&:fullscreen]:[background:var(--app-background)] [&:fullscreen]:[box-sizing:border-box] max-[420px]:[width:min(100%_-_1rem,_1100px)]"><ReaderPageSkeleton /></main>;
  if (error) return <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]"><p role="status">{t("catalogUnavailable")}</p></main>;
  if (!selectedChapter) return <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]"><p>{t("chapterNotFound")}</p></main>;

  const title =
    chapter ??
    t("chapter", { number: selectedChapter.chapter_number ?? "" });
  function makeChapterOptions(chapters: MangaChapter[]): ChapterOption[] {
    return chapters
      .flatMap((chapterItem, chapterIndex) => {
        const translation =
          chapterItem.translations.find((item) => item.id_chapter === id) ??
          preferredTranslation(chapterItem.translations, readerLanguage);
        if (!translation) return [];

        const rawNumber = chapterItem.number;
        const parsedNumber =
          rawNumber === undefined ? Number.NaN : Number.parseFloat(String(rawNumber));
        const chapterLabel = t("chapter", {
          number: rawNumber ?? chapterIndex + 1,
        });

        return [
          {
            id: translation.id_chapter,
            title: chapterLabel,
            label: chapterLabel,
            number: Number.isFinite(parsedNumber) ? parsedNumber : null,
            order: chapterIndex,
            provider: translation.provider,
            mangaId: translation.mangaId,
            token: translation.token,
          },
        ];
      })
      .sort((first, second) => {
        if (first.number == null) {
          return second.number == null
            ? (first.order ?? 0) - (second.order ?? 0)
            : 1;
        }
        if (second.number == null) return -1;
        return (
          first.number - second.number ||
          (first.order ?? 0) - (second.order ?? 0)
        );
      });
  }
  const chapterOptions = makeChapterOptions(chapterList);
  const selectedIndex = chapterOptions.findIndex((option) => option.id === id);
  const nextChapter =
    selectedIndex >= 0 && selectedIndex < chapterOptions.length - 1
      ? chapterOptions[selectedIndex + 1]
      : undefined;
  const previousChapter =
    selectedIndex > 0 ? chapterOptions[selectedIndex - 1] : undefined;

  function navigateToChapter(
    option: ChapterOption,
    language = readerLanguage,
    page = chapterPage,
  ) {
    const params = new URLSearchParams({
      type: category,
      lang: language,
      chaptersPage: String(page),
    });
    const provider = option.provider ?? chapterProvider;
    const mangaId = option.mangaId ?? sourceMangaId;
    const token = option.token ?? sourceToken;
    if (provider) params.set("provider", provider);
    if (mangaId) params.set("mangaId", mangaId);
    if (token) params.set("token", token);
    if (returnTo) params.set("returnTo", returnTo);
    navigate(
      `/${encodeURIComponent(nombre ?? "")}/read/${encodeURIComponent(option.id)}/${encodeURIComponent(option.label)}?${params}`,
    );
  }
  async function navigateAdjacentChapter(direction: 1 | -1) {
    const adjacent = direction === 1 ? nextChapter : previousChapter;
    if (adjacent) {
      navigateToChapter(adjacent);
      return;
    }

    const mangaId = selectedChapter?.title_id;
    if (selectedIndex < 0 || mangaId === undefined) return;
    if (chapterProvider !== "mangadex") return;

    try {
      const pageStep = direction === 1 ? -1 : 1;
      for (
      let targetPage = chapterPage + pageStep;
      targetPage >= 1 && targetPage <= chapterPageCount;
      targetPage += pageStep
      ) {
        const manga = await getMangaDetails(
          String(mangaId),
          "all",
          targetPage,
          30,
          category === "adult",
        );
        const options = makeChapterOptions(manga.chapters.all_chapters);
        const option =
          direction === 1 ? options[0] : options[options.length - 1];
        if (option) {
          navigateToChapter(option, readerLanguage, targetPage);
          return;
        }
      }
    } catch {
      setChapterListError(t("catalogUnavailable"));
    }
  }
  const selectedChapterAvailable = selectedChapter.images.length > 0;
  const actualChapterLanguage = selectedChapter.chapter_language;
  const languageFallbackNotice =
    actualChapterLanguage &&
    !translationMatchesLanguage(actualChapterLanguage, readerLanguage)
      ? t("chapterLanguageFallback", { language: actualChapterLanguage })
      : null;

  if (contentStatus === "checking") {
    return (
      <main className="page-shell chapter-reader [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700] [width:min(100%_-_2rem,_1100px)] [margin:0_auto] [padding:1.5rem_0_3rem] [&:fullscreen]:[width:100%] [&:fullscreen]:[max-width:none] [&:fullscreen]:[height:100dvh] [&:fullscreen]:[margin:0] [&:fullscreen]:[overflow-x:hidden] [&:fullscreen]:[overflow-y:auto] [&:fullscreen]:[overscroll-behavior-y:contain] [&:fullscreen]:[padding:1rem_clamp(1rem,_3vw,_2rem)_3rem] [&:fullscreen]:[background:var(--app-background)] [&:fullscreen]:[box-sizing:border-box] max-[420px]:[width:min(100%_-_1rem,_1100px)]">
        <ReaderPageSkeleton />
      </main>
    );
  }

  if (contentStatus === "restricted") {
    return (
      <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]">
        <p role="alert">{chapterListError ?? t("adultContentRestricted")}</p>
        <Link to="/adulto">{t("adultCategory")}</Link>
      </main>
    );
  }

  const detailPath =
    chapterProvider === "mangadex"
      ? `/${encodeURIComponent(nombre ?? contentTitle)}/details/${encodeURIComponent(selectedChapter.title_id)}?type=${category}`
      : returnTo ?? "/novelas";

  async function toggleReaderFullscreen() {
    const reader = readerRef.current;
    if (!reader) return;
    setFullscreenError(null);
    try {
      if (document.fullscreenElement === reader) {
        await document.exitFullscreen();
      } else {
        await reader.requestFullscreen();
      }
    } catch {
      setFullscreenError(t("fullscreenUnavailable"));
    }
  }

  return (
    <main ref={readerRef} className="page-shell chapter-reader [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700] [width:min(100%_-_2rem,_1100px)] [margin:0_auto] [padding:1.5rem_0_3rem] [&:fullscreen]:[width:100%] [&:fullscreen]:[max-width:none] [&:fullscreen]:[height:100dvh] [&:fullscreen]:[margin:0] [&:fullscreen]:[overflow-x:hidden] [&:fullscreen]:[overflow-y:auto] [&:fullscreen]:[overscroll-behavior-y:contain] [&:fullscreen]:[padding:1rem_clamp(1rem,_3vw,_2rem)_3rem] [&:fullscreen]:[background:var(--app-background)] [&:fullscreen]:[box-sizing:border-box] max-[420px]:[width:min(100%_-_1rem,_1100px)]">
      {chapterListError && <p role="alert">{chapterListError}</p>}
      <div className={"chapter-reader__controls sticky top-[4.5rem] z-[15] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] grid-rows-[auto] items-center gap-3 my-4 rounded-xl border border-white/10 bg-[var(--app-surface)]/95 px-3 py-2 shadow-xl backdrop-blur-md [.chapter-reader:fullscreen_&]:top-0 max-[600px]:grid-cols-[minmax(0,1fr)_auto] max-[600px]:grid-rows-[auto_auto] [&_button]:min-w-0 [&_button]:cursor-pointer"}>
        <Link className="chapter-reader__back col-start-1 row-start-1 justify-self-start max-w-full truncate text-sm font-semibold text-[var(--app-text)] no-underline hover:text-[var(--app-primary)]" to={detailPath}>
          ← {contentTitle}
        </Link>
        <div className="chapter-reader__navigation col-start-2 row-start-1 flex min-w-0 items-center justify-center gap-1 max-[600px]:col-span-2 max-[600px]:col-start-1 max-[600px]:row-start-2 max-[600px]:w-full">
          <button
            type="button"
            className="chapter-reader__arrow grid h-8 w-8 min-w-8 shrink-0 place-items-center rounded-lg border-0 bg-transparent text-base text-[var(--app-text)] disabled:cursor-not-allowed disabled:opacity-45"
            aria-label={t("previousChapter")}
            disabled={!previousChapter && (selectedIndex < 0 || chapterPage >= chapterPageCount)}
            onClick={() => void navigateAdjacentChapter(-1)}
          >
            ←
          </button>
          <select
            className="w-[min(14rem,100%)] min-w-0 max-w-[22rem] cursor-pointer rounded-full px-3 py-2 text-center max-[600px]:w-[min(14rem,calc(100%_-_4.5rem))] max-[600px]:max-w-none"
            aria-label={t("selectChapter")}
            value={id}
            onChange={(event) => {
              const option = chapterOptions.find(
                (chapterOption) => chapterOption.id === event.target.value,
              );
              if (option) navigateToChapter(option);
            }}
          >
            {!chapterOptions.some((option) => option.id === id) && (
              <option value={id} disabled>
                {t("chapter", {
                  number: selectedChapter.chapter_number ?? "",
                })}
              </option>
            )}
            <option value="" disabled>
              {t("selectChapter")}
            </option>
            {chapterOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="chapter-reader__arrow grid h-8 w-8 min-w-8 shrink-0 place-items-center rounded-lg border-0 bg-transparent text-base text-[var(--app-text)] disabled:cursor-not-allowed disabled:opacity-45"
            aria-label={t("nextChapter")}
            disabled={!nextChapter && (selectedIndex < 0 || chapterPage <= 1)}
            onClick={() => void navigateAdjacentChapter(1)}
          >
            →
          </button>
        </div>
        <button
          type="button"
          className="chapter-reader__fullscreen col-start-3 row-start-1 grid h-10 w-10 place-items-center justify-self-end rounded-lg border-0 bg-transparent text-xl text-[var(--app-text)] hover:bg-white/10 focus-visible:bg-white/10 max-[600px]:col-start-2"
          aria-label={t(isFullscreen ? "exitFullscreen" : "enterFullscreen")}
          aria-pressed={isFullscreen}
          onClick={() => void toggleReaderFullscreen()}
        >
          <span aria-hidden="true">⛶</span>
        </button>
      </div>
      {fullscreenError && <p role="alert">{fullscreenError}</p>}
      <div className="chapter-reader__language [display:flex] [justify-content:flex-end] [align-items:center] [gap:0.6rem] [margin-block:0.75rem] [color:var(--app-muted)] [font-size:0.85rem] [&_label]:[display:flex] [&_label]:[align-items:center] [&_label]:[gap:0.5rem] max-[600px]:[flex-wrap:wrap] max-[600px]:[&_label]:[flex-wrap:wrap]">
        <label>
          {t("language")}
          <select
            value={readerLanguage.startsWith("es") ? "es" : "en"}
            onChange={(event) => {
              const nextLanguage = event.target.value;
              const matchingChapter = chapterList.find((chapterItem) =>
                chapterItem.translations.some(
                  (translation) => translation.id_chapter === id,
                ),
              );
              const translation = matchingChapter
                ? preferredTranslation(
                    matchingChapter.translations,
                    nextLanguage,
                  )
                : undefined;
              if (matchingChapter && translation) {
                const chapterTitle =
                  matchingChapter.number !== undefined
                    ? t("chapter", { number: matchingChapter.number })
                    : matchingChapter.title ??
                      t("chapter", { number: "" });
                if (
                  !translationMatchesLanguage(
                    translation.language,
                    nextLanguage,
                  )
                ) {
                  setLanguageNotice(
                    t("chapterLanguageFallback", {
                      language: translation.language ?? t("unknownLanguage"),
                    }),
                  );
                } else {
                  setLanguageNotice(null);
                }
                navigateToChapter(
                  {
                    id: translation.id_chapter,
                    title: translation.name ?? chapterTitle,
                    label: chapterTitle,
                    provider: translation.provider,
                    mangaId: translation.mangaId,
                    token: translation.token,
                  },
                  nextLanguage,
                );
                return;
              }
              setLanguageNotice(t("chapterLanguageUnavailableWithFallback"));
              setSearchParams((current) => {
                const next = new URLSearchParams(current);
                next.set("lang", nextLanguage);
                return next;
              });
            }}
          >
            <option value="es">{t("spanish")}</option>
            <option value="en">{t("english")}</option>
          </select>
        </label>
        {chapterPageCount > 1 && (
          <label>
            {t("chapterPagination")}
            <select
              aria-label={t("chapterPagination")}
              value={chapterPage}
              onChange={(event) =>
                setSearchParams((current) => {
                  const next = new URLSearchParams(current);
                  next.set("chaptersPage", event.target.value);
                  return next;
                })
              }
            >
              {Array.from({ length: chapterPageCount }, (_, index) => (
                <option key={index + 1} value={index + 1}>
                  {t("pageOf", { page: index + 1, total: chapterPageCount })}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {(languageNotice || languageFallbackNotice) && (
        <p role="status">{languageNotice ?? languageFallbackNotice}</p>
      )}
      {selectedChapterAvailable ? (
        <>
          {selectedChapter.chapter_volume && (
            <p>
              {t("volume")}: {selectedChapter.chapter_volume}
            </p>
          )}
          <div className="chapter-reader__pages [display:grid] [grid-template-columns:minmax(0,_1fr)] [justify-items:center] [gap:1rem] [&_img]:[width:min(100%,_900px)] [&_img]:[height:auto] [&_img]:[border-radius:0.5rem] [&_img]:[background:var(--app-surface)] [&_img]:[box-shadow:0_0.5rem_1.5rem_rgba(0,_0,_0,_0.18)]">
            {selectedChapter.images.map((image, index) => (
              <img
                key={image}
                src={image}
                alt={`${title} — ${t("pageNumber", { number: index + 1 })}`}
                loading="lazy"
              />
            ))}
          </div>
        </>
      ) : (
        <p role="status">{t("chapterEmpty")}</p>
      )}
      <div className="chapter-reader__floating-controls [position:fixed] [right:1.25rem] [bottom:1.25rem] [z-index:25] [display:flex] [align-items:center] [gap:0.4rem] max-[600px]:[right:0.6rem] max-[600px]:[bottom:0.6rem]">
        {showScrollTop && (
          <button
            type="button"
            className="chapter-reader__top [display:grid] [width:2.7rem] [height:2.7rem] [place-items:center] [border:1px_solid_color-mix(in_srgb,_var(--app-primary)_60%,_transparent)] [border-radius:999px] [background:var(--app-primary)] [color:#fff] [font-size:1.2rem] [font-weight:700] [box-shadow:0_0.5rem_1.5rem_rgba(0,_0,_0,_0.28)] [cursor:pointer] [&:hover]:[filter:brightness(1.08)] [&:focus-visible]:[outline:2px_solid_var(--app-text)] [&:focus-visible]:[outline-offset:3px]"
            aria-label={t("backToTop")}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            <span aria-hidden="true">↑</span>
          </button>
        )}
      </div>
    </main>
  );
}

export default ReadChapter;