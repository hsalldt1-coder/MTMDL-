import type { GuidanceDocument, UnitProfile } from "../types/directive";
import { computeExecutionTuesdayISO, computeHeaderSundayISO } from "../utils/dateFormula";

export const DEFAULT_UNIT_PROFILE: UnitProfile = {
  battalion: "2",
  company: "8",
  province: "Bắc Ninh",
  compilerRole: "CHÍNH TRỊ VIÊN",
  signerName: "Thượng úy Dương Văn Hợi",
  defaultTime: "20 giờ 00",
  defaultMethod: "Quán triệt tập trung.",
  defaultParticipants: "",
};

export const PROVINCE_PRESETS = [
  "Bắc Ninh",
  "Bắc Giang",
  "Lạng Sơn",
  "Thái Nguyên",
  "Hà Nội",
  "Hải Phòng",
  "Quảng Ninh",
];

export const TIME_PRESETS = [
  "20 giờ 00",
  "19 giờ 30",
  "19 giờ 00",
  "14 giờ 00",
  "08 giờ 00",
];

export const METHOD_PRESETS = [
  "Quán triệt tập trung.",
  "Sinh hoạt tập trung tại hội trường đại đội.",
  "Kết hợp quán triệt tập trung và đọc bảng tin pháp luật.",
];

export function createSampleDecember2026Guidance(profile: UnitProfile = DEFAULT_UNIT_PROFILE): GuidanceDocument {
  const w1Start = "2026-11-30";
  const w2Start = "2026-12-07";
  const w3Start = "2026-12-14";
  const w4Start = "2026-12-21";

  const w1Header = computeHeaderSundayISO(w1Start);
  const w2Header = computeHeaderSundayISO(w2Start);
  const w3Header = computeHeaderSundayISO(w3Start);
  const w4Header = computeHeaderSundayISO(w4Start);

  return {
    id: "sample-dec-2026",
    createdAt: new Date().toISOString(),
    sourceLabel: "Mẫu hướng dẫn số 782/HD-TrĐ (Tháng 12/2026 — Trung đoàn 2, Sư đoàn 3)",
    month: 12,
    year: 2026,
    congVanRef:
      'Công văn số 599/HĐ-TH ngày 16 tháng 4 năm 2013 của Hội đồng phối hợp phổ biến, giáo dục pháp luật về triển khai thực hiện mô hình "Mỗi tuần một điều luật" tại đơn vị;',
    keHoachSuDoanRef:
      "Kế hoạch số 140/KH-SĐ ngày 18/01/2026 của Sư đoàn về công tác phổ biến, giáo dục pháp luật năm 2026;",
    huongDanTrungDoanRef:
      'Hướng dẫn số 782/HD-TrĐ ngày 27 tháng 11 năm 2026 của Trung đoàn về thực hiện "Mỗi tuần một điều luật" tháng 12 năm 2026.',
    weeks: [
      {
        weekNumber: 1,
        startDateISO: w1Start,
        endDateISO: "2026-12-06",
        headerDateISO: w1Header,
        executionDateISO: computeExecutionTuesdayISO(w1Header),
        executionTime: profile.defaultTime,
        method: profile.defaultMethod,
        participantCount: profile.defaultParticipants,
        legalDocumentTitle:
          "Thông tư số 143/TT-BQP ngày 27/12/2023 của Bộ Quốc phòng về quy định xử lý kỷ luật trong Quân đội nhân dân Việt Nam.",
        articleTitle: "Điều 28. Vi phạm các quy định về bảo đảm an toàn",
        articleBody: `1. Vi phạm các quy định phòng chống cháy nổ; bảo đảm an toàn trong huấn luyện, công tác, lao động, học tập, sinh hoạt và an toàn giao thông thì bị kỷ luật khiển trách hoặc cảnh cáo.
2. Nếu vi phạm một trong các trường hợp sau thì bị kỷ luật từ hạ bậc lương, giáng chức, cách chức đến giáng cấp bậc quân hàm
a) Đã bị xử lý kỷ luật mà còn vi phạm;
b) Là người có chuyên môn nghiệp vụ hoặc thiếu trách nhiệm trong việc ngăn chặn hậu quả;
c) Để xảy ra mất an toàn về người, vũ khí, trang bị, phương tiện, tài sản.`,
        isArticleComplete: true,
      },
      {
        weekNumber: 2,
        startDateISO: w2Start,
        endDateISO: "2026-12-13",
        headerDateISO: w2Header,
        executionDateISO: computeExecutionTuesdayISO(w2Header),
        executionTime: profile.defaultTime,
        method: profile.defaultMethod,
        participantCount: profile.defaultParticipants,
        legalDocumentTitle:
          "Thông tư số 143/TT-BQP ngày 27/12/2023 của Bộ Quốc phòng về quy định xử lý kỷ luật trong Quân đội nhân dân Việt Nam.",
        articleTitle: "Điều 42. Đánh bạc, tổ chức đánh bạc, gá bạc; cho vay nặng lãi",
        articleBody: `1. Đánh bạc, tổ chức đánh bạc, gá bạc trái phép; cho vay nặng lãi dưới bất kỳ hình thức nào, thì bị kỷ luật khiển trách hoặc cảnh cáo.
2. Nếu vi phạm một trong các trường hợp sau thì bị kỷ luật từ hạ bậc lương, giáng chức, cách chức đến giáng cấp bậc quân hàm
a) Là chỉ huy;
b) Đã bị xử lý kỷ luật mà còn vi phạm;
c) Lôi kéo người khác tham gia;
d) Cho thuê địa điểm đánh bạc.`,
        isArticleComplete: true,
      },
      {
        weekNumber: 3,
        startDateISO: w3Start,
        endDateISO: "2026-12-20",
        headerDateISO: w3Header,
        executionDateISO: computeExecutionTuesdayISO(w3Header),
        executionTime: profile.defaultTime,
        method: profile.defaultMethod,
        participantCount: profile.defaultParticipants,
        legalDocumentTitle:
          "Nghị định số 27/2016/NĐ-CP Nghị định quy định một số chế độ, chính sách đối với HSQ, BS phục vụ tại ngũ, xuất ngũ và thân nhân của HSQ, BS tại ngũ.",
        articleTitle:
          "Điều 7. Chế độ trợ cấp xuất ngũ một lần, trợ cấp tạo việc làm, cấp tiền tàu xe, phụ cấp đi đường đối với hạ sĩ quan, binh sĩ xuất ngũ",
        articleBody: `1. Ngoài chế độ bảo hiểm xã hội một lần được hưởng theo quy định của pháp luật về bảo hiểm xã hội, hạ sĩ quan, binh sĩ khi xuất ngũ được trợ cấp xuất ngũ một lần, cứ mỗi năm phục vụ trong Quân đội được trợ cấp bằng 02 tháng tiền lương cơ sở theo quy định của Chính phủ tại thời điểm xuất ngũ. Trường hợp có tháng lẻ được tính như sau: Dưới 01 tháng không được hưởng trợ cấp xuất ngũ; từ đủ 01 tháng đến đủ 06 tháng được hưởng trợ cấp bằng 01 tháng tiền lương cơ sở; từ trên 06 tháng trở lên đến 12 tháng được hưởng trợ cấp bằng 02 tháng tiền lương cơ sở.
2. Hạ sĩ quan, binh sĩ phục vụ tại ngũ thời hạn đủ 30 tháng, khi xuất ngũ được trợ cấp thêm 02 tháng phụ cấp quân hàm hiện hưởng; trường hợp nếu xuất ngũ trước thời hạn 30 tháng thì thời gian phục vụ tại ngũ từ tháng thứ 25 đến dưới 30 tháng được trợ cấp thêm 01 tháng phụ cấp quân hàm hiện hưởng.
3. Hạ sĩ quan, binh sĩ hoàn thành nghĩa vụ phục vụ tại ngũ theo quy định của Luật Nghĩa vụ quân sự khi xuất ngũ được trợ cấp tạo việc làm bằng 06 tháng tiền lương cơ sở theo quy định của Chính phủ tại thời điểm xuất ngũ.
4. Hạ sĩ quan, binh sĩ khi xuất ngũ được đơn vị trực tiếp quản lý tổ chức buổi gặp mặt chia tay trước khi xuất ngũ, mức chi 50.000 đồng/người; được đơn vị tiễn và đưa về địa phương nơi cư trú theo quy định hoặc cấp tiền tàu, xe (loại phổ thông) và phụ cấp đi đường từ đơn vị về nơi cư trú.`,
        isArticleComplete: true,
      },
      {
        weekNumber: 4,
        startDateISO: w4Start,
        endDateISO: "2026-12-27",
        headerDateISO: w4Header,
        executionDateISO: computeExecutionTuesdayISO(w4Header),
        executionTime: profile.defaultTime,
        method: profile.defaultMethod,
        participantCount: profile.defaultParticipants,
        legalDocumentTitle:
          "Nghị định số 27/2016/NĐ-CP Nghị định quy định một số chế độ, chính sách đối với HSQ, BS phục vụ tại ngũ, xuất ngũ và thân nhân của HSQ, BS tại ngũ.",
        articleTitle: "Điều 8. Chế độ đào tạo, học nghề, giải quyết việc làm khi xuất ngũ",
        articleBody: `1. Hạ sĩ quan, binh sĩ trước khi nhập ngũ đang học tập hoặc có giấy gọi vào học tại các trường thuộc cơ sở giáo dục nghề nghiệp, cơ sở giáo dục đại học thì được bảo lưu kết quả, được tiếp nhận vào học tại các trường đó.
Trường hợp hạ sĩ quan, binh sĩ hoàn thành nghĩa vụ phục vụ tại ngũ, khi xuất ngũ nếu có nhu cầu đào tạo nghề và đủ điều kiện được hỗ trợ đào tạo nghề thì được hỗ trợ đào tạo nghề theo quy định tại Nghị định số 61/2015/NĐ-CP ngày 09 tháng 7 năm 2015 của Chính phủ quy định về chính sách hỗ trợ tạo việc làm và Quỹ quốc gia về việc làm.
2. Hạ sĩ quan, binh sĩ trước khi nhập ngũ đang làm việc tại cơ quan Nhà nước, tổ chức chính trị, tổ chức chính trị - xã hội thì khi xuất ngũ cơ quan, tổ chức đó phải có trách nhiệm tiếp nhận lại, bố trí việc làm và bảo đảm thu nhập không thấp hơn trước khi nhập ngũ; trường hợp cơ quan, tổ chức đó đã giải thể thì cơ quan, tổ chức cấp trên trực tiếp có trách nhiệm bố trí việc làm phù hợp. Trường hợp cơ quan, tổ chức cấp trên trực tiếp đó đã giải thể hoặc không có cơ quan, tổ chức cấp trên trực tiếp thì Sở Lao động - Thương binh và Xã hội có trách nhiệm chủ trì, phối hợp với các cơ quan nhà nước có liên quan cùng cấp để giải quyết việc làm.
3. Hạ sĩ quan, binh sĩ trước khi nhập ngũ đang làm việc tại tổ chức kinh tế thì khi xuất ngũ tổ chức đó phải có trách nhiệm tiếp nhận lại, bố trí việc làm và bảo đảm tiền lương, tiền công tương xứng với vị trí việc làm và tiền lương, tiền công trước khi nhập ngũ; trường hợp tổ chức kinh tế đã chấm dứt hoạt động, giải thể hoặc phá sản thì việc giải quyết chế độ, chính sách đối với hạ sĩ quan, binh sĩ xuất ngũ được thực hiện như đối với người lao động của tổ chức kinh tế đó theo quy định của pháp luật về bảo hiểm xã hội hiện hành; cơ quan Bảo hiểm xã hội địa phương nơi tổ chức kinh tế nói trên đóng bảo hiểm xã hội chịu trách nhiệm thanh toán chế độ bảo hiểm xã hội theo quy định hiện hành.
4. Hạ sĩ quan, binh sĩ được tiếp nhận vào làm việc tại các cơ quan nhà nước, tổ chức, các cơ sở kinh tế thuộc các thành phần kinh tế được xếp lương theo công việc đảm nhiệm, thời gian phục vụ tại ngũ được tính vào thời gian công tác và được hưởng chế độ, chính sách theo quy định hiện hành đối với cán bộ, công chức, viên chức và người lao động của cơ sở kinh tế đó.
5. Hạ sĩ quan, binh sĩ xuất ngũ theo quy định tại Khoản 1 Điều 43 và Khoản 1 Điều 48 Luật Nghĩa vụ quân sự năm 2015, khi về địa phương được chính quyền các cấp, cơ quan, tổ chức ưu tiên sắp xếp việc làm và cộng điểm trong tuyển sinh, tuyển dụng công chức, viên chức; trong thời gian tập sự được hưởng 100% mức lương và phụ cấp của ngạch tuyển dụng tương ứng với trình độ đào tạo./.`,
        isArticleComplete: true,
      },
    ],
  };
}
