import { NextResponse, NextRequest } from 'next/server';
import { unstable_cache } from 'next/cache';
import { getGames } from '@/lib/crud';
import { getSteamPrice } from '@/lib/steam-api';
import { CC_TO_CURRENCY, formatPriceByCc } from '@/lib/currency';
import { getEffectiveCurrency } from '@/lib/currency-session';
import { toUsd, getRateToUsd, convertCurrency } from '@/lib/currency-rates';
import { FilterOptions } from '@/app/components/browse/Filter';

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60; // 2592000

const getCachedGamesWithPrices = unstable_cache(
    async (
        page: number,
        pageSize: number,
        cc: string,
        searchQuery?: string,
        filters?: FilterOptions,
        sortBy?: string
    ) => {
        const iso = CC_TO_CURRENCY[cc] ?? 'USD';
        const rate = iso !== 'USD' ? await getRateToUsd(iso) : 1;

        const games = await getGames(page, pageSize, searchQuery, filters, sortBy);
        const enrichedGames = await Promise.all(
            games.map(async (game) => {
                const steamPrice = await getSteamPrice(game.id, cc);
                if (steamPrice && steamPrice.price === 0) {
                    return { ...game, price: 0, priceFormatted: 'Free' };
                }
                if (steamPrice) {
                    const steamIso = steamPrice.currency?.toUpperCase();
                    if (!steamIso || steamIso === iso) {
                        return {
                            ...game,
                            price: steamPrice.price,
                            priceFormatted: steamPrice.priceFormatted,
                        };
                    }
                    const converted = await convertCurrency(steamPrice.price, steamIso, iso);
                    if (converted != null) {
                        return {
                            ...game,
                            price: converted,
                            priceFormatted: formatPriceByCc(converted, cc),
                        };
                    }
                }
                const dbPrice = Number(game.price);
                if (dbPrice === 0) {
                    return { ...game, price: 0, priceFormatted: 'Free' };
                }
                if (rate == null) {
                    // Rate not available — show USD price rather than mislabel the currency
                    return { ...game, price: dbPrice, priceFormatted: formatPriceByCc(dbPrice, 'us') };
                }
                const converted = dbPrice * rate;
                return {
                    ...game,
                    price: converted,
                    priceFormatted: formatPriceByCc(converted, cc),
                };
            })
        );
        return enrichedGames;
    },
    ['games-list'],
    { revalidate: THIRTY_DAYS_SECONDS }
);

export async function GET(request: NextRequest) {
    const cc = await getEffectiveCurrency();

    try {
        const url = new URL(request.url);
        const searchParams = url.searchParams;
        const pageRaw = searchParams.get('page');
        const pageSizeRaw = searchParams.get('pageSize');
        const searchQuery = searchParams.get('searchQuery') || undefined;
        const sortBy = searchParams.get('sortBy') || undefined;
        
        if (pageRaw === null || pageSizeRaw === null) {
            return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
        }
        
        const page = Number(pageRaw);
        const pageSize = Number(pageSizeRaw);
        
        // Parse filter parameters
        const filters: FilterOptions = {};
        
        // Parse genres
        const genresParam = searchParams.get('genres');
        if (genresParam) {
            try {
                filters.genres = JSON.parse(genresParam);
            } catch {
                return NextResponse.json({ error: 'Invalid genres parameter' }, { status: 400 });
            }
        }
        
        const tagsParam = searchParams.get('tags');
        if (tagsParam) {
            try {
                filters.tags = JSON.parse(tagsParam);
            } catch {
                return NextResponse.json({ error: 'Invalid tags parameter' }, { status: 400 });
            }
        }
          // Parse price range (values are in selected currency; convert to USD for DB)
        const priceMinParam = searchParams.get('priceMin');
        const priceMaxParam = searchParams.get('priceMax');
        const currencyParam = searchParams.get('currency');
        if (priceMinParam !== null && priceMaxParam !== null) {
            let minUsd = Number(priceMinParam);
            let maxUsd = Number(priceMaxParam);
            const iso = currencyParam ? CC_TO_CURRENCY[currencyParam] : 'USD';
            if (iso && iso !== 'USD' && maxUsd > 0) {
                const maxConverted = await toUsd(maxUsd, iso);
                if (maxConverted != null) maxUsd = maxConverted;
                if (minUsd > 0) {
                    const minConverted = await toUsd(minUsd, iso);
                    if (minConverted != null) minUsd = minConverted;
                }
            }
            filters.priceRange = { min: minUsd, max: maxUsd };
        }

        const enrichedGames = await getCachedGamesWithPrices(
            page,
            pageSize,
            cc,
            searchQuery,
            Object.keys(filters).length > 0 ? filters : undefined,
            sortBy
        );

        return NextResponse.json({ games: enrichedGames });
    } catch (error) {
        console.error('Error fetching games:', error);
        return NextResponse.json(
            { message: 'Server Error', error: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}
