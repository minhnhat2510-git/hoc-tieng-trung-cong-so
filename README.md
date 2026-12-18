# 中文 Công sở – app ôn tiếng Trung công sở

PWA cá nhân để ôn từ vựng, mẫu câu, ngữ pháp và bài khóa của khóa tiếng Trung công sở. Chạy offline, cài lên iPhone qua Safari → Chia sẻ → Thêm vào MH chính.

- Dữ liệu: `src/data/sessions/*.json` (mỗi buổi học một file, có thể sửa tay).
- Tạo dữ liệu từ bản tóm tắt: `node scripts/md2json.mjs <thư_mục_md>` (không ghi đè file đã có; thêm `--force` để tạo lại).
- Chạy thử: `npm run dev`. Build: `npm run build`. Push lên `main` là tự deploy GitHub Pages.
