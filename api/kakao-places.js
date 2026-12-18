/**
 * Vercel Serverless Function: /api/kakao-places
 * 카카오 로컬 API(키워드 장소 검색)를 서버에서 대신 호출해 실제 존재하는 장소 목록을 반환합니다.
 * 호출 예시: /api/kakao-places?query=마포구%20카페%20녹차&size=5
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const restApiKey = process.env.KAKAO_REST_API_KEY;
  if (!restApiKey) {
    return res.status(500).json({
      error: '서버에 KAKAO_REST_API_KEY 환경변수가 설정되지 않았습니다. Vercel Settings > Environment Variables 확인 후 Redeploy 해주세요.'
    });
  }

  const query = (req.query.query || '').toString().trim();
  const size = Math.min(Number(req.query.size) || 5, 15);

  if (!query) {
    return res.status(400).json({ error: '검색어(query)가 필요합니다.' });
  }

  try {
    const url = `https://dapi.kakao.com/v2/local/search/keyword.json?query=${encodeURIComponent(query)}&size=${size}`;
    const upstreamRes = await fetch(url, {
      headers: {
        Authorization: `KakaoAK ${restApiKey}`
      }
    });

    const data = await upstreamRes.json();

    if (!upstreamRes.ok) {
      return res.status(upstreamRes.status).json({
        error: data?.message || `Kakao API Error (${upstreamRes.status})`
      });
    }

    // 프론트엔드와 Gemini 프롬프트에서 쓰기 편한 형태로 정제
    const places = (data.documents || []).map((item) => ({
      spotName: item.place_name || '',
      category: item.category_name ? item.category_name.split('>').pop().trim() : '',
      location: item.road_address_name || item.address_name || '',
      phone: item.phone || '',
      placeUrl: item.place_url || ''
    }));

    return res.status(200).json({ query, places });
  } catch (err) {
    return res.status(500).json({
      error: '카카오 로컬 API 프록시 요청 중 오류가 발생했습니다.',
      detail: err.message
    });
  }
}
