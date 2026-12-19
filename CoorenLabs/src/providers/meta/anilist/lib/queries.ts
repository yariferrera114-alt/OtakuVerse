export const HOME_QUERY = `
  query ($season: MediaSeason, $seasonYear: Int) {
    spotlight: Page(page: 1, perPage: 12) {
      media(type: ANIME, status: RELEASING, isAdult: false, sort: TRENDING_DESC) {
        ...listFields
        description
        season
        seasonYear
        nextAiringEpisode { timeUntilAiring episode }
      }
    }
    trending: Page(page: 1, perPage: 20) {
    media(type: ANIME, isAdult: false, sort: TRENDING_DESC) { ...listFields }
    }
    popular: Page(page: 1, perPage: 12) {
    media(type: ANIME, isAdult: false, sort: POPULARITY_DESC) { ...listFields }
    }
    popularNovels: Page(page: 1, perPage: 12) {
      media(type: MANGA, format: NOVEL, isAdult: false, sort: POPULARITY_DESC) {
        ...listFields
      }
    }
    popularWebtoons: Page(page: 1, perPage: 12) {
      media(type: MANGA, format: MANGA, countryOfOrigin: KR, isAdult: false, sort: POPULARITY_DESC) {
        ...listFields
      }
    }
    recentNovels: Page(page: 1, perPage: 30) {
    media(type: MANGA, format: NOVEL, isAdult: false, sort: UPDATED_AT_DESC) {
      ...listFields
    }
    }
    recentWebtoons: Page(page: 1, perPage: 30) {
    media(type: MANGA, format: MANGA, countryOfOrigin: KR, isAdult: false, sort: UPDATED_AT_DESC) {
      ...listFields
    }
    }
    novelRecommendations: Page(page: 1, perPage: 1) {
    media(type: MANGA, format: NOVEL, isAdult: false, sort: POPULARITY_DESC) {
      recommendations(sort: RATING_DESC, perPage: 12) {
        nodes { mediaRecommendation { ...listFields } }
      }
    }
    }
    webtoonRecommendations: Page(page: 1, perPage: 1) {
    media(type: MANGA, format: MANGA, countryOfOrigin: KR, isAdult: false, sort: POPULARITY_DESC) {
      recommendations(sort: RATING_DESC, perPage: 12) {
        nodes { mediaRecommendation { ...listFields } }
      }
    }
    }
    seasonal: Page(page: 1, perPage: 20) {
    media(type: ANIME, season: $season, seasonYear: $seasonYear, isAdult: false, sort: POPULARITY_DESC) { ...listFields }
    }
    allTime: Page(page: 1, perPage: 20) {
    media(type: ANIME, isAdult: false, sort: SCORE_DESC) { ...listFields }
    }
    comingSoon: Page(page: 1, perPage: 20) {
      media(type: ANIME, status: NOT_YET_RELEASED, isAdult: false, sort: POPULARITY_DESC) {
        ...listFields
        description
        startDate { year month day }
        type
      }
    }
    comingSoonManga: Page(page: 1, perPage: 20) {
      media(type: MANGA, status: NOT_YET_RELEASED, isAdult: false, sort: POPULARITY_DESC) {
        ...listFields
        description
        startDate { year month day }
        type
      }
    }
  }

  fragment listFields on Media {
    id
    title { romaji english }
    coverImage { extraLarge }
    bannerImage
    format
    episodes
    status
    type
    countryOfOrigin
    updatedAt
    startDate { year month day }
  }
`;

export const ANIME_DETAIL_QUERY = `
  query ($id: Int) {
    Media(id: $id, type: ANIME) {
      id
      title { romaji english native }
      coverImage { extraLarge color }
      bannerImage
      description
      season
      seasonYear
      episodes
      duration
      nextAiringEpisode { timeUntilAiring episode }
      status
      format
      genres
      averageScore
      meanScore
      popularity
      favourites
      source
      countryOfOrigin
      startDate { year month day }
      endDate { year month day }
      studios { nodes { name isAnimationStudio } }
      trailer { id site thumbnail }
      streamingEpisodes { title thumbnail }
      synonyms
      tags { name rank }
      relations {
        edges {
          relationType
          node {
            id
            title { romaji english }
            coverImage { extraLarge }
            format
            status
            episodes
            type
            season
            seasonYear
            startDate { year }
          }
        }
      }
      characters(sort: [ROLE, RELEVANCE, ID], perPage: 25) {
        edges {
          role
          node { id name { userPreferred } image { large } }
          voiceActors(language: JAPANESE, sort: [RELEVANCE, ID]) {
            id
            name { userPreferred }
            image { large }
          }
        }
      }
      recommendations(sort: RATING_DESC, perPage: 12) {
        nodes {
          mediaRecommendation {
            id
            title { romaji english }
            coverImage { extraLarge }
            format
            status
            episodes
            averageScore
            season
            seasonYear
          }
        }
      }
    }
  }
`;

export const MANGA_DETAIL_QUERY = `
  query ($id: Int) {
    Media(id: $id, type: MANGA) {
      id
      title { romaji english native }
      coverImage { extraLarge color }
      bannerImage
      description(asHtml: false)
      status
      format
      chapters
      volumes
      countryOfOrigin
      source
      genres
      averageScore
      startDate { year month day }
      endDate { year month day }
      siteUrl
      recommendations(sort: RATING_DESC, perPage: 12) {
        nodes {
          mediaRecommendation {
            id
            title { romaji english native }
            coverImage { extraLarge }
            format
            countryOfOrigin
            isAdult
          }
        }
      }
    }
  }
`;

export const SEARCH_QUERY = `
  query ($search: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        total currentPage lastPage hasNextPage perPage
      }
      media(search: $search, type: ANIME, sort: [POPULARITY_DESC, SCORE_DESC]) {
        id
        title { romaji english }
        coverImage { extraLarge color }
        bannerImage
        format
        status
        episodes
        averageScore
        season
        seasonYear
      }
    }
  }
`;
