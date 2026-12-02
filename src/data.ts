export type Question = {
  number: number;
  category: string;
  question: string;
  answer: string;
  intersectionPosition: number;
  funFact: string;
  source: string;
  verification?: string;
};

export type CardKind = 'Lucky' | 'Unlucky' | 'Neutral';

export type MysteryCard = {
  id: number;
  kind: CardKind;
  title: string;
  detail: string;
  effect: string;
};

export const SECRET_WORD = 'SPOTLIGHTEFFECT';
export const VERTICAL_COLUMN = 4;

export type CrosswordRowGeometry = {
  intersectionIndex: number;
  rowStartColumn: number;
  intersectionColumn: number;
  answerLength: number;
};

export type CrosswordGeometry = {
  secretColumnIndex: number;
  columnCount: number;
  rows: CrosswordRowGeometry[];
};

export function calculateCrosswordGeometry(questions: Question[]): CrosswordGeometry {
  const maxIntersectionIndex = questions.reduce((maximum, question) => {
    const index = question.intersectionPosition - 1;
    return Number.isInteger(index) && index >= 0 ? Math.max(maximum, index) : maximum;
  }, 0);
  const boardOffset = Math.max(0, maxIntersectionIndex - VERTICAL_COLUMN);
  const secretColumnIndex = VERTICAL_COLUMN + boardOffset;
  const rows = questions.map((question) => {
    const selectedIndex = question.intersectionPosition - 1;
    const intersectionIndex = Number.isFinite(selectedIndex) ? selectedIndex : 0;
    const rowStartColumn = secretColumnIndex - intersectionIndex;
    return {
      intersectionIndex,
      rowStartColumn,
      intersectionColumn: rowStartColumn + intersectionIndex,
      answerLength: normalizeAnswer(question.answer).length,
    };
  });
  const columnCount = Math.max(
    secretColumnIndex + 1,
    ...rows.map((row) => row.rowStartColumn + row.answerLength),
  );
  return { secretColumnIndex, columnCount, rows };
}

export const DEFAULT_QUESTIONS: Question[] = [
  {
    number: 1,
    category: 'FOOD AND FRUIT',
    question: 'Loại trái cây có lớp vỏ nhiều gai, mùi hương đặc trưng, thường được mệnh danh là vua của các loại trái cây ở Đông Nam Á là gì?',
    answer: 'SAURIENG',
    intersectionPosition: 1,
    funFact: 'Sầu riêng được mệnh danh là "vua của các loại trái cây" tại nhiều quốc gia Đông Nam Á. Loại quả này có mùi hương rất đặc trưng, đến mức một số khách sạn và phương tiện giao thông công cộng ở khu vực Đông Nam Á có quy định hạn chế mang sầu riêng vào.',
    source: 'Approved classroom database',
  },
  {
    number: 2,
    category: 'POKEMON',
    question: 'Pokémon màu vàng, có khả năng phóng điện và là người bạn đồng hành nổi tiếng của Ash Ketchum tên là gì?',
    answer: 'PIKACHU',
    intersectionPosition: 1,
    funFact: 'Pikachu thuộc hệ Điện (Electric-type). Trong thế giới Pokémon, má của Pikachu có những túi điện đặc biệt giúp tích trữ và phóng điện.',
    source: 'Approved classroom database',
  },
  {
    number: 3,
    category: 'ASTRONOMY',
    question: 'Đường đi có tính chu kỳ mà một hành tinh hoặc vệ tinh chuyển động quanh một thiên thể khác được gọi là gì?',
    answer: 'ORBIT',
    intersectionPosition: 1,
    funFact: 'Quỹ đạo của các hành tinh quanh Mặt Trời có dạng gần hình elip, chứ không phải những đường tròn hoàn hảo. Trái Đất mất khoảng 365,25 ngày để hoàn thành một vòng quỹ đạo quanh Mặt Trời.',
    source: 'Approved classroom database',
  },
  {
    number: 4,
    category: 'INTERNATIONAL MUSIC',
    question: 'Nữ ca sĩ nổi tiếng với chuyến lưu diễn The Eras Tour và các album 1989, Reputation là ai?',
    answer: 'TAYLORSWIFT',
    intersectionPosition: 1,
    funFact: 'The Eras Tour được xây dựng như một hành trình âm nhạc đi qua nhiều giai đoạn sáng tác khác nhau trong sự nghiệp của Taylor Swift. Mỗi phần biểu diễn gắn với một album hoặc một "kỷ nguyên" âm nhạc.',
    source: 'Approved classroom database',
  },
  {
    number: 5,
    category: 'VIETNAMESE HISTORY',
    question: 'Ai là người lãnh đạo cuộc khởi nghĩa Lam Sơn và sau đó lên ngôi vua với niên hiệu Thuận Thiên?',
    answer: 'LELOI',
    intersectionPosition: 1,
    funFact: 'Khởi nghĩa Lam Sơn bắt đầu năm 1418 dưới sự lãnh đạo của Lê Lợi. Sau thắng lợi, ông lên ngôi hoàng đế năm 1428, mở đầu triều Hậu Lê.',
    source: 'Approved classroom database',
  },
  {
    number: 6,
    category: 'TECHNOLOGY',
    question: 'Dòng điện thoại thông minh nổi tiếng của Apple, được giới thiệu lần đầu vào năm 2007, có tên là gì?',
    answer: 'IPHONE',
    intersectionPosition: 1,
    funFact: 'Steve Jobs giới thiệu chiếc iPhone đầu tiên vào ngày 9/1/2007. Sản phẩm này kết hợp điện thoại, thiết bị nghe nhạc và khả năng truy cập Internet trong một thiết bị.',
    source: 'Approved classroom database',
  },
  {
    number: 7,
    category: 'WORLD CUISINE',
    question: 'Món mì Ý gồm những sợi mì dài, thường được dùng cùng sốt cà chua hoặc sốt kem, có tên gọi là gì?',
    answer: 'SPAGHETTI',
    intersectionPosition: 4,
    funFact: 'Spaghetti là một trong những dạng pasta nổi tiếng nhất của ẩm thực Ý. Tên gọi này có nguồn gốc từ tiếng Ý, chỉ những sợi pasta nhỏ, dài.',
    source: 'Approved classroom database',
  },
  {
    number: 8,
    category: 'K-POP AND IDOL CULTURE',
    question: 'Trong EP đầu tay COLOR OUTSIDE THE LINES, CORTIS có một ca khúc khai thác sở thích thời trang của các thành viên, từ việc săn đồ vintage ở Dongmyo đến những lần tụ tập tại Hongdae. Ca khúc đó có tên là gì?',
    answer: 'FASHION',
    intersectionPosition: 4,
    funFact: 'Dongmyo là một địa điểm nổi tiếng ở Seoul đối với những người yêu thích săn đồ secondhand và vintage. Hongdae lại được biết đến với văn hóa giới trẻ, thời trang đường phố, âm nhạc và nghệ thuật biểu diễn.',
    source: 'CORTIS interview / Weverse Magazine — verify before presenting',
    verification: 'Teacher verification recommended for this approved reference before class.',
  },
  {
    number: 9,
    category: 'VIETNAMESE LEGEND',
    question: 'Người anh hùng cưỡi ngựa sắt đánh giặc Ân, được nhân dân tôn là Phù Đổng Thiên Vương, có tên gọi quen thuộc là gì?',
    answer: 'THANHGIONG',
    intersectionPosition: 1,
    funFact: 'Theo truyền thuyết dân gian, Thánh Gióng lớn nhanh như thổi sau khi nghe tiếng gọi cứu nước. Khi ngựa sắt phun lửa và roi sắt gãy, Gióng còn nhổ tre bên đường để tiếp tục đánh giặc.',
    source: 'Approved classroom database',
  },
  {
    number: 10,
    category: 'WORLD GEOGRAPHY',
    question: 'Ngọn núi có đỉnh cao nhất thế giới tính từ mực nước biển, nằm trong dãy Himalaya, có tên là gì?',
    answer: 'EVEREST',
    intersectionPosition: 1,
    funFact: 'Đỉnh Everest nằm trên biên giới Nepal và Khu tự trị Tây Tạng của Trung Quốc. Độ cao được công bố chính thức trong phép đo chung năm 2020 là 8.848,86 mét.',
    source: 'Approved classroom database',
  },
  {
    number: 11,
    category: 'INTERNATIONAL FOOTBALL',
    question: 'Tổ chức quản lý bóng đá thế giới, đồng thời tổ chức giải FIFA World Cup, có tên viết tắt là gì?',
    answer: 'FIFA',
    intersectionPosition: 1,
    funFact: 'FIFA được thành lập ngày 21/5/1904 tại Paris, Pháp. Đây là tổ chức quản lý bóng đá cấp quốc tế và chịu trách nhiệm tổ chức World Cup nam và nhiều giải đấu quốc tế khác.',
    source: 'Approved classroom database',
  },
  {
    number: 12,
    category: 'FILM AND STREAMING',
    question: 'Nền tảng xem phim trực tuyến nổi tiếng với biểu tượng chữ N màu đỏ, có nhiều bộ phim và series độc quyền, tên là gì?',
    answer: 'NETFLIX',
    intersectionPosition: 4,
    funFact: 'Netflix ban đầu hoạt động theo mô hình cho thuê DVD qua đường bưu điện tại Mỹ vào năm 1997, trước khi phát triển dịch vụ xem phim trực tuyến.',
    source: 'Approved classroom database',
  },
  {
    number: 13,
    category: 'PHYSICS',
    question: 'Nhà vật lý nổi tiếng với thuyết tương đối và phương trình E = mc² là ai?',
    answer: 'EINSTEIN',
    intersectionPosition: 1,
    funFact: 'Albert Einstein nhận Giải Nobel Vật lý năm 1921, chủ yếu vì lời giải thích hiệu ứng quang điện, chứ không phải trực tiếp vì thuyết tương đối.',
    source: 'Approved classroom database',
  },
  {
    number: 14,
    category: 'DIGITAL CONTENT CREATION',
    question: 'Ứng dụng chỉnh sửa video phổ biến, có nhiều mẫu dựng video, hiệu ứng và được sử dụng rộng rãi trên điện thoại, tên là gì?',
    answer: 'CAPCUT',
    intersectionPosition: 1,
    funFact: 'CapCut là ứng dụng chỉnh sửa video thuộc hệ sinh thái công nghệ ByteDance. Ứng dụng này phổ biến nhờ các công cụ dựng video ngắn, mẫu dựng sẵn, hiệu ứng và phụ đề.',
    source: 'Approved classroom database',
  },
  {
    number: 15,
    category: 'VIETNAMESE CULTURE',
    question: 'Dịp lễ truyền thống đánh dấu năm mới theo âm lịch của người Việt được gọi là gì?',
    answer: 'TET',
    intersectionPosition: 1,
    funFact: 'Tết Nguyên đán là dịp lễ truyền thống quan trọng nhất của người Việt. Đây là thời điểm nhiều gia đình sum họp, tưởng nhớ tổ tiên, chúc Tết và thực hiện các phong tục đón năm mới.',
    source: 'Approved classroom database',
  },
];

export const MYSTERY_CARDS: MysteryCard[] = [
  { id: 1, kind: 'Lucky', title: 'SPOTLIGHT BOOST', detail: 'Opening team +3 points', effect: 'opening-plus-3' },
  { id: 2, kind: 'Lucky', title: 'PASS THE GOLD', detail: 'Transfer 2 points from opponent', effect: 'transfer-2' },
  { id: 3, kind: 'Lucky', title: 'DOUBLE SPOTLIGHT', detail: 'Opening team +5, opponent +3', effect: 'opening-plus-5-opponent-plus-3' },
  { id: 4, kind: 'Lucky', title: 'DIM THE OPPONENT', detail: 'Opposing team −3 points', effect: 'opponent-minus-3' },
  { id: 5, kind: 'Lucky', title: 'SINGING CHALLENGE', detail: 'Teacher confirms both performances', effect: 'singing' },
  { id: 6, kind: 'Unlucky', title: 'SPOTLIGHT TAX', detail: 'Opening team −3 points', effect: 'opening-minus-3' },
  { id: 7, kind: 'Unlucky', title: 'SHARE THE STAGE', detail: 'Opening team transfers 2 points', effect: 'opening-transfer-2' },
  { id: 8, kind: 'Unlucky', title: 'NO EFFECT', detail: 'Nothing changes this round', effect: 'none' },
  { id: 9, kind: 'Neutral', title: 'SCORE SWAP', detail: 'Swap current scores', effect: 'swap' },
  { id: 10, kind: 'Neutral', title: 'MEET IN THE MIDDLE', detail: 'Equalize both scores', effect: 'average' },
];

export function normalizeAnswer(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[\s-]/g, '');
}

export function validateQuestions(questions: Question[]): string[] {
  const errors: string[] = [];
  if (questions.length !== 15) errors.push('Exactly 15 questions are required.');
  questions.forEach((question, index) => {
    const row = index + 1;
    const answer = normalizeAnswer(question.answer);
    if (!answer) errors.push(`Row ${row}: answer cannot be empty.`);
  });
  errors.push(...validateCrosswordGeometry(questions));
  return errors;
}

export function validateCrosswordGeometry(questions: Question[]): string[] {
  const geometry = calculateCrosswordGeometry(questions);
  const errors: string[] = [];
  questions.forEach((question, index) => {
    const row = index + 1;
    const answer = normalizeAnswer(question.answer);
    const position = question.intersectionPosition;
    const intersectionIndex = position - 1;
    const secretLetter = SECRET_WORD[index];
    const rowGeometry = geometry.rows[index];

    if (!Number.isInteger(position) || position < 1 || position > answer.length) {
      errors.push(`Row ${row}: intersection position must be between 1 and ${answer.length || 1}.`);
    }
    if (answer[intersectionIndex] !== secretLetter) {
      errors.push(`Row ${row}: position ${position} gives “${answer[intersectionIndex] ?? '—'}”, but the secret letter is “${secretLetter}”.`);
    }
    if (rowGeometry.intersectionColumn !== geometry.secretColumnIndex) {
      errors.push(`Row ${row}: intersection does not align with the secret column.`);
    }
  });
  return errors;
}
