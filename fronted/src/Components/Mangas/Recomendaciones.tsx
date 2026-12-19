import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { MangaCategory } from "../../api/manga.api";
import { useMangaStore } from "../../store/useManga.store";
import Carousel from "../Commun/Carousel";
import { MediaGridSkeleton } from "../Commun/LoadingSkeleton";
import MediaCard from "../Commun/MediaCard";

interface RecomendacionesProps {
  slug: string;
  language: string;
  tipo: MangaCategory | "adult";
}

function Recomendaciones({ slug, language, tipo }: RecomendacionesProps) {
  const { t } = useTranslation();
  const loadRecomendaciones = useMangaStore(
    (state) => state.mangaRecomendaciones,
  );
  const recommendations = useMangaStore((state) => state.recomendations);
  const loading = useMangaStore((state) => state.recommendationsLoading);
  const error = useMangaStore((state) => state.recommendationsError);

  useEffect(() => {
    if (slug) void loadRecomendaciones(slug, language, tipo);
  }, [language, loadRecomendaciones, slug, tipo]);

  return (
    <section>
      {loading && <MediaGridSkeleton count={5} />}
      {error && <p role="status">{t("catalogUnavailable")}</p>}
      {!loading && !error && recommendations.length === 0 && (
        <p>{t("noRecommendations")}</p>
      )}
      {recommendations.length > 0 && (
        <Carousel
          label={t("recommendations")}
          heading={t("recommendations")}
          previousLabel={t("carouselPrevious")}
          nextLabel={t("carouselNext")}
        >
          {recommendations.map((manga) => (
            <MediaCard
              key={manga._id}
              title={manga.title}
              image={manga.thumbnail}
              posterOnly
              to={`/${encodeURIComponent(manga.slug ?? manga._id)}/details/${encodeURIComponent(manga._id)}?type=${tipo}`}
            />
          ))}
        </Carousel>
      )}
    </section>
  );
}

export default Recomendaciones;