import axios from 'axios';

export interface YouTubeStats {
  viewCount: string;
  subscriberCount: string;
  videoCount: string;
  channelTitle: string;
  thumbnails: {
    default: { url: string };
    medium: { url: string };
    high: { url: string };
  };
}

export interface AnalyticsReport {
  day: string;
  views: number;
  watchTime: number;
  subscribers: number;
}

export const youtubeService = {
  getChannelStats: async (accessToken: string): Promise<YouTubeStats> => {
    const response = await axios.get('https://www.googleapis.com/youtube/v3/channels', {
      params: {
        part: 'statistics,snippet',
        mine: true,
      },
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (response.data.items && response.data.items.length > 0) {
      const stats = response.data.items[0].statistics;
      const snippet = response.data.items[0].snippet;
      return {
        viewCount: stats.viewCount,
        subscriberCount: stats.subscriberCount,
        videoCount: stats.videoCount,
        channelTitle: snippet.title,
        thumbnails: snippet.thumbnails,
      };
    }
    throw new Error('Channel not found');
  },

  getAnalytics: async (accessToken: string): Promise<AnalyticsReport[]> => {
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const response = await axios.get('https://youtubeanalytics.googleapis.com/v2/reports', {
      params: {
        ids: 'channel==MINE',
        startDate,
        endDate,
        metrics: 'views,estimatedMinutesWatched,subscribersGained,subscribersLost',
        dimensions: 'day',
        sort: 'day',
      },
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (response.data.rows) {
      return response.data.rows.map((row: any[]) => ({
        day: row[0],
        views: row[1],
        watchTime: Math.round(row[2] / 60), // Convert minutes to hours
        subscribers: row[3] - row[4], // Net subscribers
      }));
    }
    return [];
  },
};
