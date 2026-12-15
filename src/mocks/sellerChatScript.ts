import "server-only";

import type { ChatEvent } from "@/shared/types/chat/events";
import { sellerScript, tokens, type MockFrame } from "./chatScript";
import type { SellerState } from "./demoState";
import { confirmDraft, issueDraft } from "./seller";

/**
 * 판매자 채널 목 시나리오 — 상품 등록 초안(HITL) → 승인.
 *
 * 순서는 실제 AI 서버 계약을 따른다:
 *   등록 요청: meta{product} → progress… → token… → draft → done{keep}
 *   승인:      meta{confirm} → token… → action PRODUCT_UPDATED → done{refresh}
 *   승인 실패: meta{confirm} → action PRODUCT_UPDATE_FAILED → done{keep}
 *
 * 승인 결과를 화면에 어떻게 반영할지(승인 상태 전이·목록 재조회)는 전부 FE 의 기존 로직이
 * 정한다. 목은 이벤트만 계약대로 보낸다 — 데모용 분기를 FE 에 두지 않기 위해서다.
 */

function frame(delay: number, event: ChatEvent): MockFrame {
  return { delay, type: event.type, data: event.data };
}

export interface SellerTurnBody {
  message?: string;
  action?: string;
  draftId?: string;
}

export interface SellerTurn {
  frames: MockFrame[];
  /** 바뀐 상태 — 있으면 SSE 응답 헤더에 Set-Cookie 로 싣는다 */
  nextState?: SellerState;
}

const REGISTER_INTENT = /등록|올려|새 상품|신상품|추가해/;
const ANALYSIS_INTENT = /매출|분석|리포트|판매량|재고/;

const FAIL_MESSAGES = {
  ALREADY_PROCESSED: "이미 처리된 초안이에요. 상품 목록에서 결과를 확인해 주세요.",
  EXPIRED: "초안 유효시간이 지나 등록하지 않았어요. 다시 요청해 주세요.",
  UNKNOWN_DRAFT: "더 이상 유효하지 않은 초안이에요. 새 초안으로 다시 요청해 주세요.",
} as const;

export function sellerTurn(state: SellerState, body: SellerTurnBody, now = Date.now()): SellerTurn {
  // 승인 — 발화가 아니라 최상위 action/draftId 로 온다(발화≠동의, 계약 v2)
  if (body.action === "confirm" && typeof body.draftId === "string") {
    const { state: next, outcome } = confirmDraft(state, body.draftId, now);
    if (!outcome.ok) {
      return {
        nextState: next,
        frames: [
          frame(200, { type: "meta", data: { lane: "confirm" } }),
          frame(400, {
            type: "action",
            data: {
              type: "PRODUCT_UPDATE_FAILED",
              message: FAIL_MESSAGES[outcome.reason],
              productId: "",
            },
          }),
          frame(150, { type: "done", data: { finishReason: "stop", panel: "keep" } }),
        ],
      };
    }
    return {
      nextState: next,
      frames: [
        frame(200, { type: "meta", data: { lane: "confirm" } }),
        frame(500, { type: "progress", data: { text: "상품을 등록하고 있어요" } }),
        ...tokens(`'${outcome.product.name}' 상품을 등록했어요. 상품 목록 맨 위에서 확인할 수 있어요.`),
        frame(200, {
          type: "action",
          data: {
            type: "PRODUCT_UPDATED",
            message: `'${outcome.product.name}' 등록 완료`,
            productId: outcome.product.productId,
          },
        }),
        frame(150, { type: "done", data: { finishReason: "stop", panel: "refresh" } }),
      ],
    };
  }

  const message = (body.message ?? "").trim();

  if (REGISTER_INTENT.test(message)) {
    const { state: next, draft } = issueDraft(state, now);
    return {
      nextState: next,
      frames: [
        frame(200, { type: "meta", data: { lane: "product" } }),
        frame(400, { type: "progress", data: { text: "요청하신 상품 정보를 정리하고 있어요" } }),
        frame(700, { type: "progress", data: { text: "같은 카테고리 상품의 가격대를 확인하고 있어요" } }),
        ...tokens("등록 초안을 만들었어요. 내용을 확인하고 [등록]을 누르면 바로 판매를 시작해요."),
        frame(300, { type: "draft", data: draft }),
        frame(150, { type: "done", data: { finishReason: "stop", panel: "keep" } }),
      ],
    };
  }

  if (ANALYSIS_INTENT.test(message)) return { frames: sellerScript() };

  return {
    frames: [
      frame(200, { type: "meta", data: { lane: "general" } }),
      ...tokens(
        "데모에서는 상품 등록을 체험할 수 있어요. 예를 들어 \"러닝용 물병 상품 등록해줘\"라고 요청해 보세요.",
      ),
      frame(150, { type: "done", data: { finishReason: "stop", panel: "keep" } }),
    ],
  };
}
