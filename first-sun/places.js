// 해돋이 명소. 풍경은 3D로 모델링해 그린 그림이에요: art/{id}_dawn·rise·day.webp (동트기 전·해 뜰 때·해 뜬 뒤)
// top: 그림이 담은 높이, refl: 물에 비치는 자리 보정(왼쪽, 오른쪽)
const PLACES=[
 ['jeongdongjin','강릉 정동진',37.690,129.034],['ganjeolgot','울산 간절곶',35.359,129.361],['homigot','포항 호미곶',36.077,129.569],['haeundae','부산 해운대',35.158,129.160],
 ['seongsan','제주 성산일출봉',33.458,126.943],['hangang','서울 한강',37.517,126.960],['hyangiram','여수 향일암',34.592,127.803],['waemok','당진 왜목마을',37.047,126.528]
].map(([id,name,lat,lon])=>({id,name,lat,lon}));
const VIEW={jeongdongjin:{refl:[.170,.024]},ganjeolgot:{refl:[.030,.178]},homigot:{refl:[.028,.060]},haeundae:{refl:[.016,.030]},seongsan:{refl:[.186,.016]},hangang:{refl:[.022,.022]},hyangiram:{refl:[.013,.012],top:1.4},waemok:{refl:[.070,.046]},sea:{refl:[.045,.100]}};
