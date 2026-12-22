"""원본 그림 모음(source.png)에서 화면용 그림을 잘라 public/art 에 넣는다. 실행: python3 scripts/art/crop.py"""
import cv2, numpy as np, os
H = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(H, "../../public/art")
im = cv2.imread(os.path.join(H, "source.png"), cv2.IMREAD_UNCHANGED)
a = im[:, :, 3:4] / 255.0
rgb = (im[:, :, :3] * a + 255 * (1 - a)).astype(np.uint8)
# 배너에 남는 영어 글자 끝부분을 지운다
m = np.zeros(rgb.shape[:2], np.uint8); m[118:290, 312:604] = 255
rgb = cv2.inpaint(rgb, m, 7, cv2.INPAINT_TELEA)
BOX = {  # 이름: (왼쪽, 위, 오른쪽, 아래)
  "hero-laptop": (566, 74, 911, 367), "rocket": (936, 76, 1232, 365),
  "kit-nextjs": (228, 397, 411, 668), "kit-react": (612, 397, 819, 668), "kit-ai": (1000, 399, 1234, 668),
  "empty-folder": (412, 886, 566, 1012), "purchase-check": (658, 878, 898, 1034), "gift": (962, 878, 1228, 1078),
  "cat-starter": (54, 712, 124, 778), "cat-web": (212, 712, 282, 778), "cat-saas": (520, 712, 590, 778),
  "cat-full": (668, 710, 738, 780), "cat-ai": (820, 710, 890, 780),
}
for n, (x0, y0, x1, y1) in BOX.items():
    c = rgb[y0:y1, x0:x1]
    c = cv2.resize(c, None, fx=2, fy=2, interpolation=cv2.INTER_LANCZOS4)
    s = cv2.GaussianBlur(c, (0, 0), 1.6); c = cv2.addWeighted(c, 1.35, s, -.35, 0)
    if n.startswith("cat-"):  # 아이콘 바탕을 흰색으로 바꿔 어떤 색 칸 위에도 얹을 수 있게 한다
        bg = np.median(np.vstack([c[:6].reshape(-1, 3), c[-6:].reshape(-1, 3)]), 0)
        c = np.clip(c / bg * 255 * 1.02, 0, 255).astype(np.uint8)
    cv2.imwrite(f"{OUT}/{n}.webp", c, [cv2.IMWRITE_WEBP_QUALITY, 88])
    print(n, c.shape[1], c.shape[0], "왼쪽 가운데 색", "#%02X%02X%02X" % tuple(int(v) for v in np.median(c[:, :6].reshape(-1, 3), 0)[::-1]))

# 로고: 사용자가 준 아이콘에서 흰 바깥만 투명하게
g = cv2.imread(os.path.join(H, "logo-source.jpg")); h, w = g.shape[:2]
k = np.zeros((h + 2, w + 2), np.uint8)
for p in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]: cv2.floodFill(g.copy(), k, p, 0, (12,) * 3, (12,) * 3, 4 | (255 << 8) | cv2.FLOODFILL_MASK_ONLY | cv2.FLOODFILL_FIXED_RANGE)
al = cv2.erode(cv2.bitwise_not(k[1:-1, 1:-1]), np.ones((3, 3), np.uint8), iterations=2); al = cv2.GaussianBlur(al, (0, 0), .8)
ys, xs = np.where(al > 128); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
cv2.imwrite(f"{OUT}/logo.png", cv2.resize(np.dstack([g, al])[y0:y1, x0:x1], (192, 192), interpolation=cv2.INTER_AREA))
