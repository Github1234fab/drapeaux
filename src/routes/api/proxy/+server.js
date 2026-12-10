import { env } from '$env/dynamic/private';

export const prerender = false;

const REGION_MAP = {
	europe: 'Europe',
	asia: 'Asia',
	america: 'Americas',
	americas: 'Americas',
	africa: 'Africa',
	oceania: 'Oceania'
};

function toV5Url(rawUrl) {
	const parsed = new URL(rawUrl);
	if (parsed.hostname !== 'restcountries.com') {
		return rawUrl;
	}

	const regionMatch = parsed.pathname.match(/\/region\/([^/]+)/i);
	if (regionMatch) {
		const regionKey = regionMatch[1].toLowerCase();
		const regionName = REGION_MAP[regionKey] || regionMatch[1];
		return `https://api.restcountries.com/countries/v5?region=${encodeURIComponent(regionName)}`;
	}

	return 'https://api.restcountries.com/countries/v5';
}

function normalizeCountry(c) {
	return {
		name: {
			common: c.names?.common || '',
			official: c.names?.official || ''
		},
		translations: c.names?.translations || {},
		flags: {
			png: c.flag?.url_png || '',
			svg: c.flag?.url_svg || ''
		},
		capital: (c.capitals || []).map((cap) => cap.name).filter(Boolean),
		currencies: Object.fromEntries(
			(c.currencies || []).map((cur) => [cur.code, { name: cur.name, symbol: cur.symbol }])
		),
		demonyms: c.demonyms || {},
		region: c.region || ''
	};
}

export async function GET({ url }) {
	const endpoint = url.searchParams.get('endpoint');
	if (!endpoint) {
		return new Response(JSON.stringify({ error: 'Missing endpoint' }), {
			status: 400,
			headers: {
				'Content-Type': 'application/json'
			}
		});
	}

	try {
		const decoded = decodeURIComponent(endpoint);
		const targetUrl = toV5Url(decoded);
		const headers = {};
		if (env.RESTCOUNTRIES_API_KEY) {
			headers['Authorization'] = `Bearer ${env.RESTCOUNTRIES_API_KEY}`;
		}

		const response = await fetch(targetUrl, { headers });
		const data = await response.json();

		if (!response.ok) {
			return new Response(JSON.stringify(data), {
				status: response.status,
				headers: {
					'Access-Control-Allow-Origin': '*',
					'Content-Type': 'application/json'
				}
			});
		}

		const objects = data?.data?.objects;
		const payload = Array.isArray(objects) ? objects.map(normalizeCountry) : data;

		return new Response(JSON.stringify(payload), {
			status: 200,
			headers: {
				'Access-Control-Allow-Origin': '*',
				'Content-Type': 'application/json'
			}
		});
	} catch (err) {
		return new Response(JSON.stringify({ error: 'Server error', details: err.message }), {
			status: 500,
			headers: {
				'Content-Type': 'application/json'
			}
		});
	}
}
