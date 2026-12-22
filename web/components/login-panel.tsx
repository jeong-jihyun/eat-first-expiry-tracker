import type { ProviderId } from "@/lib/core";
import { Icon } from "./icons";
import { SnsButtons } from "./sns-button";

const GOOD = [
  { icon: "library", title: "구매한 키트 보관", text: "버전과 설치 안내를 한곳에서 봅니다" },
  { icon: "kit", title: "출시 알림", text: "기다리는 키트가 나오면 알려 드립니다" },
  { icon: "license", title: "저장소 초대", text: "구매하면 GitHub 계정으로 코드를 받습니다" },
];
export function LoginPanel({ options, next, title }: { options: ProviderId[]; next: string; title: string }) {
  return (
    <div className="login">
      <div className="login-side">
        <h1>{title}</h1>
        <ul>{GOOD.map((g) => <li key={g.title}><i><Icon name={g.icon} /></i><span><b>{g.title}</b>{g.text}</span></li>)}</ul>
        <img src="/art/gift.webp" width={532} height={400} alt="" />
      </div>
      <div className="login-box">
        <h2>{options.length ? "간편 로그인" : "로그인을 준비하고 있습니다"}</h2>
        <p>{options.length ? "처음이면 자동으로 가입됩니다." : "곧 구글, 카카오, 네이버로 로그인할 수 있습니다."}</p>
        <SnsButtons options={options} next={next} />
      </div>
    </div>
  );
}
