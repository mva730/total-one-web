// compressionUtils.ts
import type { IFixtureData } from '../types';

export class CompressionUtils {
  static decompressFromDBFormat(compressedData: any): IFixtureData | null {
    if (!compressedData?.i) {
      console.warn('Invalid compressed data:', compressedData);
      return null;
    }

    // ВОЗВРАЩАЕМ IFixtureData с поддержкой total3
    const decompressed: IFixtureData = {
      fixture: {
        id: compressedData.i,
        referee: null,
        timezone: compressedData.tz || 'UTC',
        date: compressedData.f?.d || compressedData.d,
        timestamp: compressedData.ts || compressedData.f?.ts,
        status: {
          long: this.statusLongMap[compressedData.f?.s] || 'Not Started',
          short: compressedData.f?.s || 'NS',
          elapsed: compressedData.f?.el || null,
        },
      },
      league: {
        id: compressedData.l?.i || 0,
        name: compressedData.l?.n || '',
        country: compressedData.l?.c || '',
        logo: compressedData.l?.l || '',
        flag: compressedData.l?.f || '',
      },
      teams: {
        home: {
          id: compressedData.t?.h?.i || 0,
          name: compressedData.t?.h?.n || '',
          logo: compressedData.t?.h?.l || '',
          winner: compressedData.t?.h?.w,
        },
        away: {
          id: compressedData.t?.a?.i || 0,
          name: compressedData.t?.a?.n || '',
          logo: compressedData.t?.a?.l || '',
          winner: compressedData.t?.a?.w,
        },
      },
      goals: {
        home: compressedData.g?.h || 0,
        away: compressedData.g?.a || 0,
      },
      score: {
        halftime: {
          home: compressedData.sc?.h?.h || 0,
          away: compressedData.sc?.h?.a || 0,
        },
        fulltime: {
          home: compressedData.sc?.f?.h || 0,
          away: compressedData.sc?.f?.a || 0,
        },
        extratime: {},
        penalty: {
          home: 0,
          away: 0,
        },
      },
      evaluation: compressedData.ev
        ? {
            total1FirstHalf: {
              probability: compressedData.ev.t1fh || 0,
            },
            total2Match: {
              probability: compressedData.ev.t2m || 0,
            },
            total3Match: {
              probability: compressedData.ev.t3m || 0,
            },
          }
        : undefined,
      isFavourite: false,
      isLive: this.isLiveStatus(compressedData.f?.s),
      localDate: compressedData.d,
      isHandicapMatch: compressedData.hcap === 1,
      favorite:
        compressedData.fav === 1
          ? 'home'
          : compressedData.fav === 2
            ? 'away'
            : undefined,
    };

    return decompressed;
  }

  private static statusLongMap: { [short: string]: string } = {
    NS: 'Not Started',
    '1H': 'First Half',
    HT: 'Halftime',
    '2H': 'Second Half',
    ET: 'Extra Time',
    BT: 'Break Time',
    P: 'Penalty In Progress',
    SUSP: 'Match Suspended',
    INT: 'Match Interrupted',
    FT: 'Match Finished',
    AET: 'Match Finished After Extra Time',
    PEN: 'Match Finished After Penalty',
    PST: 'Match Postponed',
    CANC: 'Match Cancelled',
    ABD: 'Match Abandoned',
    AWD: 'Technical Loss',
    WO: 'WalkOver',
    LIVE: 'In Progress',
  };

  private static isLiveStatus(statusShort: string): boolean {
    const liveStatuses = ['1H', '2H', 'HT', 'ET', 'BT', 'P', 'LIVE'];
    return liveStatuses.includes(statusShort);
  }
}
