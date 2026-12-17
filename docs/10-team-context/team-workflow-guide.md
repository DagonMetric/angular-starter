# Team Workflow Step-by-Step Guide (Team အတွက် အဆင့်ဆင့် အသုံးပြုပုံ လမ်းညွှန်)

ဤလမ်းညွှန်သည် Developer များနှင့် AI Agents (Antigravity / Gemini, Claude Code, Copilot စသည်) အားလုံး တူညီသော Project Knowledge Base ပေါ်တွင် ချောမွေ့စွာ ပူးပေါင်းလုပ်ဆောင်နိုင်ရန် အဆင့်ဆင့် လုပ်ဆောင်ရမည့် လုပ်ငန်းစဉ် ဖြစ်သည်။

## ဖြေရှင်းပေးသည့် အဓိက ပြဿနာ ၅ ချက်

| ပြဿနာ                                                               | ဖြေရှင်းထားသည့် ဖိုင် / စနစ်                                                                                                                    |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Database / Data Model ကို ဘာကြောင့် ဒီလိုဆောက်ထားလဲ တခြား Agent မသိခြင်း    | [`docs/09-decisions/`](../09-decisions/README.md) (ADRs — Schema & Contract section ပါဝင်)                                               |
| 2. Developer တစ်ယောက်ရဲ့ Architecture ဆုံးဖြတ်ချက်ကို နောက် Agent မသိခြင်း       | [`docs/09-decisions/`](../09-decisions/README.md) + [`AGENTS.md`](../../AGENTS.md)                                                      |
| 3. Agent တစ်ခုက Code ပြင်ပြီး နောက် Agent က Code အဟောင်းပေါ် ဆက်လုပ်နေခြင်း    | Pre-Flight Sync (`git status` / `git log`) + `npm run verify:docs-sync`                                                                 |
| 4. Developer တစ်ယောက်နဲ့ Agent ဆွေးနွေးထားတာကို တခြား Developer ပြန်မယူနိုင်ခြင်း | [`docs/10-team-context/handoffs/`](./handoffs/README.md) + [`.github/PULL_REQUEST_TEMPLATE.md`](../../.github/PULL_REQUEST_TEMPLATE.md) |
| 5. Project ရဲ့ ပြီးစီး/လုပ်ဆောင်ဆဲ/နောက်လုပ်မယ့် အဆင့်တွေကို Agent တွေ မသိခြင်း          | [`docs/10-team-context/STATUS.md`](./STATUS.md) + [`ROADMAP.md`](./ROADMAP.md)                                                          |

---

## အဆင့် ၁ — အလုပ်မစခင် (Session Start / Pre-Flight Sync)

Developer တစ်ယောက်က Feature branch အသစ်ဖွင့်ပြီး AI Agent နဲ့ အလုပ်စတိုင်း —

1. `git pull` အရင်လုပ်ပြီး နောက်ဆုံး code နှင့် docs များကို ယူပါ။
2. `AGENTS.md` နှင့် [`.agents/skills/team-workflow/SKILL.md`](../../.agents/skills/team-workflow/SKILL.md) အရ AI Agent က အလုပ်မစခင် အောက်ပါတို့ကို အရင်ဖတ်ပြီးမှ code စပြင်ပါမည် —
   - `git status --short` နှင့် `git log -n 10 --oneline` (တခြားသူပြင်ထားတဲ့ code အသစ်များကို သိစေရန်)
   - [`STATUS.md`](./STATUS.md) (ဘယ်သူ ဘယ် branch မှာ ဘာလုပ်နေလဲ၊ collision မဖြစ်စေရန်)
   - [`docs/09-decisions/README.md`](../09-decisions/README.md) (သက်ဆိုင်ရာ `Accepted` ADRs များ)
   - [`handoffs/README.md`](./handoffs/README.md) (ဆက်လုပ်ရမည့် `In Progress` handoff ရှိ/မရှိ)
3. Feature အသစ်စလုပ်လျှင် [`STATUS.md`](./STATUS.md) ၏ **Active / In-Progress Work** ဇယားတွင် မိမိတာဝန်ယူထားသော Task နှင့် Branch ကို ထည့်သွင်းပါ။

---

## အဆင့် ၂ — Architecture / Database / API ဆုံးဖြတ်ချက်ချတဲ့အခါ (ADRs)

Database table/collection structure, authentication, state management, API contract, security rules စသည့် အရေးကြီးဆုံးဖြတ်ချက်တစ်ခုခု ချတိုင်း —

1. AI Agent ကို **"`docs/09-decisions/` ထဲမှာ ADR အသစ်တစ်ခု ရေးပေးပါ"** ဟု ခိုင်းပါ။
2. [`docs/09-decisions/_template.md`](../09-decisions/_template.md) ကို ကူးယူပြီး `ADR-<NNNN>-<kebab-case-slug>.md` (ဥပမာ — `ADR-0004-firestore-data-model.md`) အဖြစ် သိမ်းပါ။
3. **Context**, **Considered Options**, **Decision Outcome ("Why")**, နှင့် **Schema / Data Model / Contract Impact** တို့ကို ရှင်းရှင်းလင်းလင်း ဖြည့်ပါ။
4. [`docs/09-decisions/README.md`](../09-decisions/README.md) index ဇယားထဲတွင် link ထည့်ပါ (`npm run verify:docs-sync` က အလိုအလျောက် စစ်ပေးသည်)။
5. ဆုံးဖြတ်ချက်အဟောင်းကို ပြောင်းလဲရပါက ဖိုင်အဟောင်းကို မဖျက်ဘဲ `Superseded by ADR-XXXX` ဟု status ပြောင်းပါ။

> [!TIP]
> သာမန် bug fix၊ စာသားပြင်ဆင်မှု (copy edit) သို့မဟုတ် UI အသေးစားပြင်ဆင်မှုများအတွက် ADR ရေးရန် မလိုအပ်ပါ။ _"နောက်လာမယ့် Developer ဒါမှမဟုတ် AI Agent က ဒါကို ဘာကြောင့် ဒီလိုဆောက်ထားတာလဲလို့ မေးနိုင်မလား?"_ ဆိုလျှင် ADR ရေးပါ။

---

## အဆင့် ၃ — အလုပ်ပြီးတဲ့အခါ / တခြား Developer ကို လွှဲတဲ့အခါ (Handoff & PR)

1. **Project Status Update**:
   - [`STATUS.md`](./STATUS.md) တွင် ပြီးစီးသွားသော အလုပ်ကို **Recently Completed** သို့ ရွှေ့ပါ။
   - နောက်ထပ်လုပ်ရမည့် အဆင့်များကို **Up Next** နှင့် ကြုံတွေ့ရသော အခက်အခဲများကို **Known Blockers & Open Questions** တွင် ဖြည့်ပါ။
2. **Distilled Session Handoff (လိုအပ်သည့်အခါ)**:
   - အလုပ်တစ်ဝက်ဖြင့် ရပ်ထားပြီး နောက် Developer / AI Agent ကို လွှဲရမည့်အခါ သို့မဟုတ် အရေးကြီးသော debugging/design ဆွေးနွေးမှုများ လုပ်ခဲ့ရသည့်အခါ [`handoffs/_template.md`](./handoffs/_template.md) မှတစ်ဆင့် `docs/10-team-context/handoffs/YYYY-MM-DD-<topic>.md` ဖန်တီးပြီး [`handoffs/README.md`](./handoffs/README.md) တွင် register လုပ်ပါ။
   - **စည်းကမ်း**: Raw chat log အရှည်ကြီး မထည့်ဘဲ အဓိက ဆုံးဖြတ်ချက်များ၊ ပြင်ထားသည့် ဖိုင်များ၊ စစ်ဆေးပြီးမှု အခြေအနေနှင့် ဆက်လုပ်ရမည့် အဆင့်အတိအကျကို ၂ မိနစ်အတွင်း ဖတ်နိုင်အောင် အနှစ်ချုပ်သာ ရေးပါ။
3. **Verification & Pull Request**:
   - Commit / PR မတင်ခင် အောက်ပါ command များဖြင့် စစ်ဆေးပါ —
     ```bash
     npm run verify:docs-sync
     npm run lint
     npm run prettier:check
     ```
   - PR ဖွင့်သည့်အခါ [`.github/PULL_REQUEST_TEMPLATE.md`](../../.github/PULL_REQUEST_TEMPLATE.md) အတိုင်း ADR link, Handoff link နှင့် Distilled AI Notes တို့ကို ဖြည့်သွင်းပါ။

---

## အဆင့် ၄ — Project အသစ်အတွက် Starter ကို Clone လုပ်တဲ့အခါ

ဤ White-label Starter ကို Project အသစ်တစ်ခုအဖြစ် Clone လုပ်သည့်အခါ ([`docs/06-template-guide.md`](../06-template-guide.md) Step 7) —

1. [`STATUS.md`](./STATUS.md) နှင့် [`ROADMAP.md`](./ROADMAP.md) ကို Project အသစ်၏ Phase 1 ရည်မှန်းချက်များဖြင့် Reset လုပ်ပါ။
2. [`handoffs/`](./handoffs/README.md) ထဲမှ template ဟောင်း handoff ဖိုင်များရှိလျှင် ရှင်းလင်းပါ (`README.md` နှင့် `_template.md` ကို ချန်ထားပါ)။
3. Starter architecture ကို ဆက်သုံးလျှင် `ADR-0001` – `ADR-0003` ကို ဆက်ထားပြီး Project အသစ်၏ Database / Auth / Backend ဆုံးဖြတ်ချက်များကို `ADR-0004+` မှ စတင်မှတ်တမ်းတင်ပါ။

---

## အသင့်သုံး Prompt နမူနာများ (AI Agent Quick Prompts)

- **အလုပ်စတင်ရန်**:
  > _"Pre-flight sync အရင်လုပ်ပြီး (`STATUS.md`, relevant ADRs, active handoffs ဖတ်ပြီး) `<feature-name>` ကို စတင်ဆောင်ရွက်ပေးပါ။"_
- **ADR အသစ်ရေးရန်**:
  > _"အခုဆုံးဖြတ်လိုက်တဲ့ `<topic>` (ဥပမာ Firestore schema / Auth flow) အတွက် `docs/09-decisions/` မှာ ADR အသစ်တစ်ခု ရေးပြီး index မှာ ထည့်ပေးပါ။"_
- **Handoff နှင့် Status Update လုပ်ရန်**:
  > _"ဒီ session မှာ ဆုံးဖြတ်ခဲ့တာနဲ့ ပြင်ထားတာတွေကို `docs/10-team-context/STATUS.md` မှာ update လုပ်ပြီး `docs/10-team-context/handoffs/` မှာ distilled handoff တစ်ခု ရေးပေးပါ။"_
