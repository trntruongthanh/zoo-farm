// Toàn bộ số liệu của game nằm ở đây: muốn chỉnh giá, tốc độ, nhiệm vụ thì sửa file này.
export const N = 44, T = 2;                 // bản đồ 44 x 44 ô, mỗi ô 2 mét
export const HOUR = 10;                     // 1 giờ trong game = 10 giây ở tốc độ 1x
export const OPEN = 7, CLOSE = 18;          // giờ đón khách
export const GATE = [21, 22];               // hai cột ô của cổng
// bãi giữ xe trước cổng (mét): khung nhựa, lối vào, lối ra, làn giữa, các ô đỗ
export const LOT = { x0: -50, x1: -10, z0: 27.4, z1: 38.6, enter: -12.5, exit: -47, dw: 2.9, aisle: 35.4, back: 32.2, boom: 41.2, cars: Array.from({ length: 9 }, (_, i) => -21 - i * 2.7), bikes: Array.from({ length: 8 }, (_, i) => -12 - i * .9) };
export const LAND = [                       // các mức đất: [x0, y0, x1, y1] tính theo ô
  { r: [10, 12, 33, 33], price: 0 }, { r: [6, 7, 37, 33], price: 6000, level: 3 }, { r: [2, 2, 41, 33], price: 18000, level: 5 },
];
export const LEVELS = [0, 120, 320, 650, 1150, 1900, 2900, 4300, 6200, 9000];

// space: số ô cần cho mỗi con; feed: lượng ăn mỗi bữa; every: số giờ ra một sản phẩm; h: chiều cao (mét)
export const SPECIES = {
  chicken: { name: 'Gà ta', model: 'chicken', price: 150, level: 1, space: 1, appeal: 3, feed: 2, prod: ['Trứng gà', 16], every: 6, h: .5, walk: .45, say: 'Cục tác!', info: 'Dễ nuôi, đẻ trứng đều. Hợp để khởi đầu.' },
  duck: { name: 'Vịt', model: 'duck', price: 190, level: 1, space: 1, appeal: 4, feed: 2, prod: ['Trứng vịt', 21], every: 7, h: .5, walk: .4, say: 'Cạp cạp!', info: 'Đi lạch bạch, trẻ con rất thích.' },
  pig: { name: 'Heo hồng', model: 'pig', price: 450, level: 1, space: 2, appeal: 8, feed: 6, prod: ['Nấm rừng', 42], every: 12, h: .92, walk: .5, say: 'Ụt ịt!', info: 'Ăn khỏe, đánh hơi được nấm.' },
  sheep: { name: 'Cừu trắng', model: 'sheep', price: 620, level: 2, space: 2, appeal: 10, feed: 5, prod: ['Len trắng', 58], every: 12, h: 1.12, walk: .5, say: 'Bê ê ê!', info: 'Cho len, hiền và thích đi theo bầy.' },
  pug: { name: 'Chó pug', model: 'pug', price: 380, level: 2, space: 1, appeal: 13, feed: 3, prod: null, h: .55, walk: .6, say: 'Gâu gâu!', info: 'Không cho sản phẩm nhưng khách mê.' },
  goldcow: { name: 'Bò vàng', model: 'cow', price: 850, level: 2, space: 3, appeal: 12, feed: 8, prod: ['Sữa tươi', 70], every: 12, h: 1.5, walk: .6, say: 'Ụm bò!', info: 'Giống bò Việt Nam khỏe mạnh, dễ chăm.', pal: { Black: 0x9a5320, White: 0xb5682c, Pink: 0xc07a68 } },
  cow: { name: 'Bò sữa', model: 'cow', price: 1200, level: 3, space: 3, appeal: 15, feed: 9, prod: ['Sữa tươi', 98], every: 12, h: 1.62, walk: .62, say: 'Ụm bòoo!', info: 'Cho nhiều sữa nhất nông trại.' },
  blackpig: { name: 'Heo mọi', model: 'pig', price: 760, level: 3, space: 2, appeal: 13, feed: 5, prod: ['Nấm rừng', 66], every: 12, h: .74, walk: .5, say: 'Éc éc!', info: 'Heo đen nhỏ con, tìm nấm rất giỏi.', pal: { 'Material.003': 0x2b2523, Material: 0x120e0d } },
  blacksheep: { name: 'Cừu đen', model: 'sheep', price: 980, level: 4, space: 2, appeal: 16, feed: 5, prod: ['Len đen', 92], every: 12, h: 1.12, walk: .5, say: 'Bê bê!', info: 'Len đen hiếm nên bán được giá.', pal: { White: 0x3a302b, Black: 0x15110f } },
  horse: { name: 'Ngựa nâu', model: 'horse', price: 1900, level: 4, space: 4, appeal: 24, feed: 9, prod: ['Vé cưỡi ngựa', 115], every: 9, h: 1.95, walk: .8, say: 'Hí hí hí!', info: 'Khách trả tiền để được cưỡi một vòng.' },
  llama: { name: 'Lạc đà không bướu', model: 'llama', price: 2400, level: 5, space: 3, appeal: 30, feed: 7, prod: ['Len cao cấp', 165], every: 12, h: 1.9, walk: .65, say: 'Hừm…', info: 'Len mềm nhất, tính hơi kiêu.' },
  whitehorse: { name: 'Ngựa bạch', model: 'horse', price: 3400, level: 6, space: 4, appeal: 40, feed: 9, prod: ['Vé cưỡi ngựa', 190], every: 9, h: 2, walk: .85, say: 'Hí hí!', info: 'Ngựa trắng quý, ai cũng muốn chụp hình.', pal: { 'Material.003': 0xe6ded2, 'Material.006': 0xb9ab9a } },
  zebra: { name: 'Ngựa vằn', model: 'zebra', price: 4800, level: 7, space: 4, appeal: 55, feed: 9, prod: ['Vé chụp ảnh', 230], every: 9, h: 1.75, walk: .8, say: 'Hi ha hi ha!', info: 'Ngôi sao của nông trại.' },
};

// cat: b = công trình, d = cây và trang trí. w, d: số ô. pen: 1 = chỉ đặt trong chuồng, 0 = đâu cũng được, -1 = chỉ đặt ngoài chuồng
export const ITEMS = {
  feeder: { cat: 'b', name: 'Máng ăn', price: 120, w: 2, d: 1, pen: 1, info: 'Thú tự đến ăn khi đói. Nhớ châm thêm.' },
  trough: { cat: 'b', name: 'Máng nước', price: 100, w: 2, d: 1, pen: 1, info: 'Thú tự đến uống khi khát.' },
  bed: { cat: 'b', name: 'Luống rau', price: 180, w: 2, d: 1, pen: -1, info: 'Bấm vào luống để gieo và thu hoạch.' },
  drink: { cat: 'b', name: 'Quầy nước mía', price: 800, w: 2, d: 2, pen: -1, level: 1, sell: 18, info: 'Khách khát sẽ ghé mua, 18 xu một ly.' },
  corn: { cat: 'b', name: 'Quầy bắp nướng', price: 950, w: 2, d: 2, pen: -1, level: 2, sell: 24, info: 'Khách đói sẽ ghé mua, 24 xu một phần.' },
  gift: { cat: 'b', name: 'Quầy lưu niệm', price: 1700, w: 2, d: 2, pen: -1, level: 3, sell: 45, info: 'Khách vui mới mua quà, 45 xu một món.' },
  wc: { cat: 'b', name: 'Nhà vệ sinh', price: 700, w: 2, d: 2, pen: -1, level: 2, info: 'Khách ở được lâu và vui hơn.' },
  barn: { cat: 'b', name: 'Nhà kho đỏ', price: 2600, w: 4, d: 3, pen: -1, level: 3, beauty: 30, info: 'Mỗi nhà kho tăng 15% giá bán nông sản, tối đa hai nhà.' },
  bench: { cat: 'b', name: 'Ghế dài', price: 60, w: 1, d: 1, pen: -1, beauty: 4, info: 'Khách mỏi chân có chỗ nghỉ.' },
  lamp: { cat: 'b', name: 'Đèn đường', price: 80, w: 1, d: 1, pen: -1, beauty: 5, info: 'Sáng lên khi trời tối.' },
  fountain: { cat: 'd', name: 'Đài phun nước', price: 1400, w: 2, d: 2, pen: -1, level: 3, beauty: 45, info: 'Điểm nhấn đẹp nhất cho quảng trường.' },
  mango: { cat: 'd', name: 'Cây xoài', price: 120, w: 1, d: 1, pen: 0, beauty: 9 },
  almond: { cat: 'd', name: 'Cây bàng', price: 120, w: 1, d: 1, pen: 0, beauty: 9 },
  redtree: { cat: 'd', name: 'Cây lá đỏ', price: 150, w: 1, d: 1, pen: 0, beauty: 12, level: 2 },
  palm: { cat: 'd', name: 'Cây dừa', price: 160, w: 1, d: 1, pen: 0, beauty: 11 },
  banana: { cat: 'd', name: 'Bụi chuối', price: 90, w: 1, d: 1, pen: 0, beauty: 7 },
  fern: { cat: 'd', name: 'Dương xỉ', price: 30, w: 1, d: 1, pen: 0, beauty: 3 },
  bushblue: { cat: 'd', name: 'Cẩm tú cầu xanh', price: 50, w: 1, d: 1, pen: -1, beauty: 6 },
  bushpink: { cat: 'd', name: 'Cẩm tú cầu hồng', price: 50, w: 1, d: 1, pen: -1, beauty: 6 },
  bushcoral: { cat: 'd', name: 'Cẩm tú cầu cam', price: 50, w: 1, d: 1, pen: -1, beauty: 6 },
  rock: { cat: 'd', name: 'Đá phủ rêu', price: 40, w: 1, d: 1, pen: 0, beauty: 4 },
  straw: { cat: 'd', name: 'Cây rơm', price: 220, w: 2, d: 2, pen: 0, beauty: 14, info: 'Rất quê, khách hay chụp hình.' },
  bale: { cat: 'd', name: 'Cuộn cỏ khô', price: 45, w: 1, d: 1, pen: 0, beauty: 4 },
};
export const CROPS = {
  cabbage: { name: 'Bắp cải', seed: 20, sell: 62, hours: 10, level: 1 },
  purple: { name: 'Cải tím', seed: 35, sell: 105, hours: 14, level: 2 },
  pumpkin: { name: 'Bí đỏ', seed: 60, sell: 190, hours: 22, level: 3 },
};
export const PATH_PRICE = 10, FENCE_PRICE = 12, WAGE = 90, REFILL = 1;

export const QUESTS = [ // go: mở công cụ nào khi bấm "Làm ngay"
  { t: 'Lát 5 ô đường mới', n: 5, key: 'path', coin: 200, xp: 20, go: 'path' },
  { t: 'Rào một chuồng thú', n: 1, key: 'pen', coin: 200, xp: 25, go: 'pen' },
  { t: 'Đặt máng ăn trong chuồng', n: 1, key: 'feeder', coin: 100, xp: 15, go: 'b' },
  { t: 'Đặt máng nước trong chuồng', n: 1, key: 'trough', coin: 100, xp: 15, go: 'b' },
  { t: 'Thả 3 con gà hoặc vịt', n: 3, key: 'poultry', coin: 300, xp: 30, go: 'animal' },
  { t: 'Đón 5 lượt khách', n: 5, key: 'guest', coin: 250, xp: 30 },
  { t: 'Thu 5 sản phẩm từ thú', n: 5, key: 'collect', coin: 250, xp: 30 },
  { t: 'Trồng 6 cây hoặc bụi hoa', n: 6, key: 'decor', coin: 250, xp: 30, go: 'd' },
  { t: 'Đặt một luống rau và gieo hạt', n: 1, key: 'sow', coin: 200, xp: 30, go: 'b' },
  { t: 'Thu hoạch một luống rau', n: 1, key: 'harvest', coin: 250, xp: 35 },
  { t: 'Mở quầy nước mía', n: 1, key: 'drink', coin: 400, xp: 45, go: 'b' },
  { t: 'Nuôi 2 con heo', n: 2, key: 'pig', coin: 350, xp: 45, go: 'animal' },
  { t: 'Thuê một người làm', n: 1, key: 'hire', coin: 300, xp: 45, go: 'farm' },
  { t: 'Thả 3 con cừu trắng', n: 3, key: 'sheep', coin: 500, xp: 60, go: 'animal' },
  { t: 'Nuôi 4 loài khác nhau', n: 4, key: '#kinds', coin: 600, xp: 70 },
  { t: 'Đón 60 lượt khách', n: 60, key: 'guest', coin: 700, xp: 80 },
  { t: 'Đạt 3 sao đánh giá', n: 3, key: '#stars', coin: 800, xp: 90 },
  { t: 'Thả 2 con bò sữa', n: 2, key: 'cow', coin: 900, xp: 100, go: 'animal' },
  { t: 'Mở rộng đất một lần', n: 1, key: 'land', coin: 1000, xp: 120, go: 'farm' },
  { t: 'Đón một thú con ra đời', n: 1, key: 'birth', coin: 800, xp: 120 },
  { t: 'Đặt đài phun nước', n: 1, key: 'fountain', coin: 900, xp: 130, go: 'd' },
  { t: 'Nuôi 8 loài khác nhau', n: 8, key: '#kinds', coin: 2000, xp: 200 },
  { t: 'Đạt 4 sao đánh giá', n: 4, key: '#stars', coin: 2500, xp: 250 },
  { t: 'Đón 500 lượt khách', n: 500, key: 'guest', coin: 4000, xp: 400 },
  { t: 'Đưa ngựa vằn về nông trại', n: 1, key: 'zebra', coin: 6000, xp: 600, go: 'animal' },
];
export const PET_NAMES = ['Bông', 'Mực', 'Tí', 'Tèo', 'Na', 'Mít', 'Bơ', 'Sữa', 'Gạo', 'Nếp', 'Mận', 'Cam', 'Quýt', 'Xoài', 'Ổi', 'Khoai', 'Bắp', 'Đậu', 'Mè', 'Dừa', 'Cốm', 'Kẹo', 'Bánh', 'Ớt', 'Tiêu', 'Vàng', 'Nâu', 'Xám', 'Mây', 'Nắng', 'Gió', 'Sao', 'Tôm', 'Tép', 'Cua', 'Ốc', 'Chuối', 'Sim', 'Mơ', 'Lúa'];
export const TALK = {
  view: ['Con nắm tay mẹ đi cho khỏi lạc!', 'Dễ thương quá trời!', 'Chụp cho em tấm hình với!', 'Nó nhìn mình kìa!', 'Ở quê mình cũng có nè.', 'Con muốn nuôi một con!', 'Mập ú luôn!'],
  sad: ['Tội nghiệp, nhìn nó đói quá.', 'Chuồng hơi dơ thì phải.', 'Sao mấy con này buồn vậy?'],
  none: ['Đi hoài chưa thấy con gì hết.', 'Đường cụt rồi, quay lại thôi.'],
  buy: ['Mát ghê!', 'Thơm quá, mua thêm nữa đi!', 'Mua về làm quà nha.'],
  noshop: ['Khát nước quá, có bán gì uống không?', 'Đói bụng rồi mà không thấy quầy nào.'],
  pretty: ['Vườn ở đây đẹp ghê!', 'Mát mẻ, nhiều cây thích thật.'],
  bye: ['Bữa sau mình quay lại nha!', 'Vui quá, đáng tiền vé!'], angry: ['Vé vậy là hơi mắc.', 'Chắc lần sau không ghé nữa.'],
};
