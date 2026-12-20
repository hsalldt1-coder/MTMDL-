import mammoth from "mammoth";

export interface PreparedUploadFile {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  previewUrl?: string;
  dataBase64?: string;
  textContent?: string;
}

async function compressImageToJpegBase64(
  file: File,
  maxDimension = 1800,
  quality = 0.86
): Promise<{ base64: string; previewUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Không thể đọc ảnh "${file.name}".`));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(`Ảnh "${file.name}" bị lỗi hoặc không hợp lệ.`));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Trình duyệt không hỗ trợ xử lý ảnh canvas."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        const base64 = dataUrl.split(",")[1] ?? "";
        resolve({
          base64,
          previewUrl: dataUrl,
          mimeType: "image/jpeg",
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Không thể đọc tệp "${file.name}".`));
    reader.onload = () => {
      const result = String(reader.result);
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.readAsDataURL(file);
  });
}

export async function prepareUploadedFiles(fileList: FileList | File[]): Promise<PreparedUploadFile[]> {
  const files = Array.from(fileList);
  const results: PreparedUploadFile[] = [];

  for (const file of files) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const lowerName = file.name.toLowerCase();

    if (file.type.startsWith("image/") || /\.(jpg|jpeg|png|webp|heic)$/i.test(lowerName)) {
      const compressed = await compressImageToJpegBase64(file);
      results.push({
        id,
        name: file.name,
        mimeType: compressed.mimeType,
        sizeBytes: file.size,
        previewUrl: compressed.previewUrl,
        dataBase64: compressed.base64,
      });
      continue;
    }

    if (
      lowerName.endsWith(".docx") ||
      file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const arrayBuffer = await file.arrayBuffer();
      const extracted = await mammoth.extractRawText({ arrayBuffer });
      const textContent = extracted.value.trim();
      if (!textContent) {
        throw new Error(`Tệp Word "${file.name}" không có nội dung văn bản đọc được.`);
      }
      results.push({
        id,
        name: file.name,
        mimeType: "text/plain",
        sizeBytes: file.size,
        textContent,
      });
      continue;
    }

    if (lowerName.endsWith(".pdf") || file.type === "application/pdf") {
      const dataBase64 = await readFileAsBase64(file);
      results.push({
        id,
        name: file.name,
        mimeType: "application/pdf",
        sizeBytes: file.size,
        dataBase64,
      });
      continue;
    }

    if (
      file.type.startsWith("text/") ||
      lowerName.endsWith(".txt") ||
      lowerName.endsWith(".md")
    ) {
      const textContent = await file.text();
      results.push({
        id,
        name: file.name,
        mimeType: "text/plain",
        sizeBytes: file.size,
        textContent,
      });
      continue;
    }

    throw new Error(
      `Định dạng tệp "${file.name}" chưa hỗ trợ. Vui lòng chọn ảnh (.jpg, .png, .webp), Word (.docx), PDF (.pdf) hoặc văn bản (.txt).`
    );
  }

  return results;
}
