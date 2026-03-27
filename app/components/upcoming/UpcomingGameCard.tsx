import React from 'react';
import Image from 'next/image';
import UpcomingPredictionChart from './UpcomingPredictionChart';
import styles from './UpcomingGameCard.module.css';

interface UpcomingGameCardProps {
  appid: number;
  name: string;
  releaseDate: string;
  descriptionRaw?: string;
  predicted2WeekPeak: number;
  predicted2WeekUpper: number;
  averagePlaytimeMinutes: number;
  medianPlaytimeMinutes: number;
  estimatedPlayerPeak: number;
  confidenceLevel: 'high' | 'medium' | 'low';
  imageUrl?: string;
  publisher?: string;
  developer?: string;
  genres?: string[];
  hidePredictions?: boolean;
  isExpanded?: boolean;
  onExpandChange?: (appid: number | null) => void;
}

/**
 * Collapsed game card for grid view.
 * Shows: name, header image, price, release date, predicted 2-week peak.
 * Expands to show charts when clicked.
 */
const UpcomingGameCard = React.memo(function UpcomingGameCard({
  appid,
  name,
  releaseDate,
  descriptionRaw,
  predicted2WeekPeak,
  predicted2WeekUpper,
  averagePlaytimeMinutes,
  medianPlaytimeMinutes,
  estimatedPlayerPeak,
  confidenceLevel,
  imageUrl: passedImageUrl,
  publisher,
  developer,
  genres = [],
  hidePredictions = false,
  isExpanded = false,
  onExpandChange,
}: UpcomingGameCardProps) {
  const [imageError, setImageError] = React.useState(false);
  
  // Use passed imageUrl if provided, otherwise fallback to placeholder
  const imageUrl = passedImageUrl && !imageError 
    ? passedImageUrl 
    : 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22460%22 height=%22215%22%3E%3Crect fill=%22%23333%22 width=%22460%22 height=%22215%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 dominant-baseline=%22middle%22 text-anchor=%22middle%22 font-family=%22sans-serif%22 font-size=%2214%22 fill=%22%23999%22%3ENo image available%3C/text%3E%3C/svg%3E';

  const formatPlayerCount = (count: number): string => {
    if (count >= 1_000_000) {
      return `${(count / 1_000_000).toFixed(1)}M`;
    }
    if (count >= 1_000) {
      return `${(count / 1_000).toFixed(1)}K`;
    }
    return String(count);
  };

  const formatPlaytime = (minutes: number): string => {
    if (minutes >= 60) {
      return `${(minutes / 60).toFixed(1)}h`;
    }
    return `${Math.round(minutes)}m`;
  };

  const parseReleaseDate = (value: string): Date | null => {
    if (!value) return null;
    const parts = value.split('-');
    if (parts.length === 3) {
      const [year, month, day] = parts.map((part) => Number(part));
      if (
        Number.isFinite(year) &&
        Number.isFinite(month) &&
        Number.isFinite(day)
      ) {
        return new Date(Date.UTC(year, month - 1, day));
      }
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const releaseDateObj = parseReleaseDate(releaseDate);
  const formattedDate = releaseDateObj
    ? releaseDateObj.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : 'TBD';

  if (isExpanded) {
    return (
      <div className={`${styles.card} ${styles.expanded}`} onClick={(e) => e.stopPropagation()}>
        <div className={styles['expanded-close']} onClick={() => onExpandChange?.(null)}>
          ✕
        </div>
        
        <div className={styles['expanded-header']}>
          <Image
            src={imageUrl}
            alt={name}
            width={460}
            height={215}
            className={styles['expanded-image']}
            unoptimized
            onError={() => setImageError(true)}
          />
          <div className={styles['expanded-title']}>
            <h2>{name}</h2>
            <p className={styles['expanded-meta']}>
              Release: {formattedDate}
            </p>
            {descriptionRaw && (
              <p className={styles['expanded-description']}>
                {descriptionRaw}
              </p>
            )}
          </div>
        </div>

        <div className={styles['expanded-content']}>
          {!hidePredictions && (
            <div className={styles['chart-section']}>
              <h3>Playtime Trend</h3>
              <div className={styles['chart-canvas']}>
                <UpcomingPredictionChart
                  peakValue={averagePlaytimeMinutes}
                  releaseDate={releaseDate}
                  label="Playtime"
                  valueFormatter={(value) => formatPlaytime(value)}
                />
              </div>
            </div>
          )}

          {!hidePredictions && (
            <div className={styles['chart-section']}>
              <h3>Estimated Player Count</h3>
              <div className={styles['stat-box']}>
                <div className={styles['stat-value']}>{formatPlayerCount(estimatedPlayerPeak)}</div>
                <div className={styles['stat-label']}>
                  Avg {formatPlaytime(averagePlaytimeMinutes)} · Median {formatPlaytime(medianPlaytimeMinutes)}
                </div>
              </div>
              <div className={styles['chart-canvas']}>
                <UpcomingPredictionChart
                  peakValue={estimatedPlayerPeak}
                  releaseDate={releaseDate}
                  variant="twoWeek"
                  label="Estimated players"
                  valueFormatter={(value) => formatPlayerCount(value)}
                />
              </div>
            </div>
          )}

          <div className={styles['chart-section']}>
            <h3>Genre & Details</h3>
            <div className={styles['genres-list']}>
              <div><strong>Genres:</strong> {genres.length > 0 ? genres.join(', ') : 'No genre'}</div>
              <div><strong>Developer:</strong> {developer || 'No developer listed'}</div>
              <div><strong>Publisher:</strong> {publisher || 'No publisher listed'}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <button className={styles.card} onClick={() => onExpandChange?.(appid)}>
      <div className={styles['image-wrapper']}>
        <Image
          src={imageUrl}
          alt={name}
          width={460}
          height={215}
          className={styles.image}
          unoptimized
          onError={() => setImageError(true)}
        />
        {!hidePredictions && (
          <div className={`${styles.badge} ${styles[`badge-${confidenceLevel}`]}`}>
            {confidenceLevel === 'high' && '✓ High'}
            {confidenceLevel === 'medium' && '~ Medium'}
            {confidenceLevel === 'low' && '? Low'}
          </div>
        )}
      </div>

      <div className={styles.info}>
        <h3 className={styles.name}>{name}</h3>

        <div className={styles.meta}>
          <div className={styles['price-date']}>
            <span className={styles.date}>{formattedDate}</span>
          </div>

          <div className={styles['card-details']}>
            <div className={styles['detail-item']}>
              <span className={styles['detail-label']}>Genre:</span> {genres.length > 0 ? genres.join(', ') : 'No genre'}
            </div>
            <div className={styles['detail-item']}>
              <span className={styles['detail-label']}>Developer:</span> {developer || 'No developer listed'}
            </div>
            <div className={styles['detail-item']}>
              <span className={styles['detail-label']}>Publisher:</span> {publisher || 'No publisher listed'}
            </div>
          </div>

          {!hidePredictions && (
            <div className={styles.prediction}>
              <div className={styles['prediction-label']}>2-week Peak Playtime</div>
              <div className={styles['prediction-value']}>
                {formatPlayerCount(predicted2WeekPeak)}
              </div>
              <div className={styles['prediction-range']}>
                ±{formatPlayerCount(predicted2WeekUpper - predicted2WeekPeak)}
              </div>
            </div>
          )}
        </div>
      </div>
    </button>
  );
});

export default UpcomingGameCard;
