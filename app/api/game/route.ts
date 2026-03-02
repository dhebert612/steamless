import { NextResponse, NextRequest } from 'next/server';
import { unstable_cache } from 'next/cache';
import { getGames } from '@/lib/crud';
import { getSteamPrice } from '@/lib/steam-api';
import { isValidCurrency, DEFAULT_CURRENCY } from '@/lib/currency';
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
        const games = await getGames(page, pageSize, searchQuery, filters, sortBy);
        const enrichedGames = await Promise.all(
            games.map(async (game) => {
                const steamPrice = await getSteamPrice(game.id, cc);
                return {
                    ...game,
                    price: steamPrice?.price ?? Number(game.price),
                    priceFormatted: steamPrice?.priceFormatted,
                };
            })
        );
        return enrichedGames;
    },
    ['games-list'],
    { revalidate: THIRTY_DAYS_SECONDS }
);

export async function GET(request: NextRequest) {
    const rawCc = request.cookies.get("currency")?.value ?? DEFAULT_CURRENCY;
    const cc = isValidCurrency(rawCc) ? rawCc : DEFAULT_CURRENCY;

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
          // Parse price range
        const priceMinParam = searchParams.get('priceMin');
        const priceMaxParam = searchParams.get('priceMax');
        if (priceMinParam !== null && priceMaxParam !== null) {
            filters.priceRange = {
                min: Number(priceMinParam),
                max: Number(priceMaxParam),
            };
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
