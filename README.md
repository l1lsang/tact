# Tact

> A lightweight, local-first desktop utility for AI-powered scheduling and task management.

Tact는 일정 관리에 드는 수고를 줄이기 위해 만드는 Windows 데스크톱 유틸리티입니다.
앱을 열고 복잡한 양식을 채우는 대신, 자연어로 할 일이나 일정을 입력하고 확인한 뒤 바로 등록할 수 있는 작업 환경을 목표로 합니다.

**현재 상태: Windows MVP 및 로컬 설치 검증** — 일정과 할 일의 로컬 저장, 주간·일간 캘린더, 일정 채팅, 빠른 추가, 시스템 트레이 및 리마인더를 개발했습니다. NSIS 설치본에서 현재 사용자 시작프로그램 등록과 예약 시각의 Windows 알림 도착을 확인했습니다. GitHub Releases 배포와 장기 실사용 검증은 진행 예정입니다.

## Overview

- **Quick Capture:** 전역 단축키로 빠르게 일정과 할 일을 입력합니다.
- **Schedule Chat:** 자연어 대화를 통해 일정 초안을 생성하고 수정합니다.
- **Calendar & Tasks:** 캘린더와 할 일 목록에서 하루와 한 주의 계획을 관리합니다.
- **Local-first:** 일정과 할 일 데이터는 사용자 컴퓨터의 SQLite에 저장합니다.
- **Background Utility:** 시스템 트레이와 알림을 통해 다른 작업을 하면서도 일정을 관리합니다.

## Design

[UI Design & System Architecture — Figma](https://www.figma.com/design/gNMZJdMwMVrfdtUEinNKtQ/Tact?node-id=0-1)

- [Today · Schedule Chat](https://www.figma.com/design/gNMZJdMwMVrfdtUEinNKtQ/Tact?node-id=3-252)
- [Weekly Calendar](https://www.figma.com/design/gNMZJdMwMVrfdtUEinNKtQ/Tact?node-id=3-443)
- [Quick Capture](https://www.figma.com/design/gNMZJdMwMVrfdtUEinNKtQ/Tact?node-id=3-667)
- [Calendar · Event Added](https://www.figma.com/design/gNMZJdMwMVrfdtUEinNKtQ/Tact?node-id=9-81)

## Tech Stack

| Area | Technology |
| --- | --- |
| Desktop application | Tauri 2 |
| Frontend | React, TypeScript, Vite |
| Styling & state management | CSS, Zustand |
| Core application | Rust |
| Local database | SQLite (rusqlite) |
| AI integration | OpenAI API · Structured Outputs |
| Package & build tools | pnpm, Cargo |
| Target platform | Windows |
| Distribution | GitHub Releases (예정) |

## System Architecture

[System Architecture — Figma](https://www.figma.com/design/gNMZJdMwMVrfdtUEinNKtQ/Tact?node-id=13-95)

```mermaid
flowchart TB
    subgraph pc[Windows PC]
        subgraph app["Tact · Tauri Application"]
            ui["React + TypeScript / WebView2<br/>Calendar · Tasks · Chat · Quick Capture"]
            commands[Tauri Commands]
            ui <-->|IPC / JSON / Events| commands
            subgraph core[Rust Application Core]
                schedule[Schedule & Task Service]
                ai[AI Service]
                system[System Service]
                repo[Repository]
                reminder[Reminder Scheduler]
                schedule <--> repo
                schedule --> reminder
                system --> reminder
            end
            commands <--> schedule
            commands <--> ai
            commands <--> system
        end
        db[(SQLite · tact.db)]
        os[Windows OS]
        keys[Windows Credential Storage]
        repo <-->|SQL| db
        system <--> os
        reminder -->|Notification| os
        ai <-->|API key lookup| keys
    end
    external((OpenAI API))
    ai <-->|HTTPS / JSON| external
```

Tact는 하나의 애플리케이션을 중심으로 구성하며 별도의 자체 백엔드 서버를 두지 않는 것을 목표로 합니다. 실제 실행 시 WebView2는 별도 프로세스를 사용할 수 있습니다.

AI는 일정 초안을 구조화하는 역할만 담당합니다. 일정 저장과 수정은 사용자가 확인한 후 Rust 애플리케이션 로직에서 검증하고 실행합니다.

## Schedule Chat Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as React UI
    participant Core as Rust Core
    participant AI as OpenAI API
    participant DB as SQLite
    User->>UI: 내일 오후 2시부터 2시간 미적분 공부
    UI->>Core: Parse request
    Core->>AI: HTTPS request
    AI-->>Core: Structured schedule draft
    Core-->>UI: Preview
    UI-->>User: 날짜, 시간, 일정명 확인
    User->>UI: 일정 추가
    UI->>Core: Confirm schedule
    Core->>DB: Validate and save
    DB-->>Core: Saved event
    Core-->>UI: Update calendar
```

## Project Structure

현재 MVP의 주요 소스 디렉터리입니다.

```text
tact/
├── src/
│   ├── components/         # 공통 UI · 편집기 · 설정
│   ├── features/
│   │   ├── calendar/
│   │   ├── workspace/      # 오늘 · 인박스 · 할 일 · 목록
│   │   ├── chat/
│   │   └── quick-capture/
│   ├── stores/              # Zustand 로컬 데이터 상태
│   ├── lib/                 # Tauri IPC · 날짜 유틸리티
│   └── types.ts
├── src-tauri/
│   ├── src/
│   │   ├── main.rs
│   │   ├── lib.rs
│   │   ├── commands.rs      # IPC 진입점
│   │   ├── domain.rs        # 도메인 모델과 값 검증
│   │   ├── services/        # 애플리케이션 로직
│   │   ├── repository.rs    # SQLite 쿼리 · 트랜잭션
│   │   ├── system/          # 시스템 트레이, 알림, 단축키
│   │   └── state.rs
│   ├── migrations/
│   ├── capabilities/
│   ├── Cargo.toml
│   └── tauri.conf.json
├── package.json
└── README.md
```

## Getting Started

Windows 개발 환경을 기준으로 합니다.

설치본으로 실행하려면 `pnpm tauri build --bundles nsis`로 Windows 설치 파일을 생성할 수 있습니다. 설치 후 Windows 시작 메뉴에서 Tact를 실행합니다. 설치된 Tact가 트레이에서 실행 중이면 개발 모드를 실행하기 전에 트레이 메뉴의 `종료`를 선택합니다.

### Prerequisites

- [Rust](https://rust-lang.org/tools/install/) 및 Cargo (`stable-msvc`)
- [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) — Desktop development with C++
- [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)
- [Node.js LTS](https://nodejs.org/)
- [pnpm](https://pnpm.io/installation)

```powershell
rustc --version
cargo --version
node -v
pnpm -v
```

### Development

프로젝트 루트에서 실행합니다.

```powershell
pnpm install
pnpm tauri dev
```

### Usage

- 오늘 화면, 캘린더 또는 인박스에서 일정과 할 일을 직접 등록하고 수정할 수 있습니다.
- 자연어 일정 채팅을 사용하려면 [OpenAI API 키 페이지](https://platform.openai.com/api-keys)에서 키를 발급한 뒤 앱 설정의 OpenAI API 입력란에 붙여넣고 키 저장을 선택합니다. OpenAI API의 결제 설정은 ChatGPT 구독과 별개입니다. 입력 내용을 초안으로 변환한 후 검토하고 추가 버튼을 눌러야 저장됩니다. API 키 없이 직접 입력 기능을 사용할 수 있습니다.
- `Alt + Space`로 빠른 추가 창을 엽니다. 단축키 등록에 실패하면 `Ctrl + Alt + Space`를 시도하며, 실제 등록된 단축키를 설정과 사이드바에서 확인할 수 있습니다.
- `Ctrl + K`로 저장된 일정, 할 일 및 목록을 검색합니다.
- 창을 닫으면 시스템 트레이에서 실행을 계속하며, 트레이 메뉴의 종료를 선택하면 앱을 종료합니다.
- 설정에서 Windows 로그인 시 Tact 자동 실행을 켜면 시작프로그램에 등록되고 로그인할 때 트레이에서 시작합니다. 자동 실행 설정을 끄면 등록이 해제됩니다.
- 시간이 지정된 새 일정은 시작 시각, 시간이 지정된 새 할 일은 기한 시각에 기본 알림을 보냅니다. 편집 화면의 리마인더에서 사전 알림이나 알림 없음을 설정할 수 있습니다. 설정의 테스트 알림 보내기 버튼으로 Windows 알림을 확인할 수 있습니다.
- 일정 및 할 일 데이터는 `%APPDATA%\com.l1lsang.tact\tact.db`에 SQLite로 저장됩니다. 첫 실행 시 디자인의 세 가지 기본 목록을 생성합니다.

현재 일정 시간은 하루 안의 시작·종료 시각을 지원합니다. 반복 일정은 매일·매주 단위이며 편집과 삭제는 반복 전체에 적용됩니다. 시간 기반 리마인더에는 실행 중인 Tact와 Windows 알림 지원 환경이 필요합니다. 설치본에서는 Tact 이름으로 Windows 알림이 발송되며, 설정에서 테스트 알림을 보낼 수 있습니다.

### Build

```powershell
pnpm tauri build
```

Rust 코드 검사 및 테스트는 `src-tauri` 디렉터리에서 실행합니다.

```powershell
cargo check
cargo fmt --check
cargo clippy
cargo test
```

## Privacy & Security

- 일정과 할 일은 로컬에 저장하는 것을 기본 원칙으로 합니다.
- AI 기능 사용 시 입력 내용, 현재 초안, 목록 이름·ID와 로컬 날짜 및 시간 정보를 OpenAI API로 전송합니다. AI 기능에는 인터넷 연결과 API 사용 비용이 필요할 수 있습니다.
- API 키는 Windows Credential Storage에 보관하며 프론트엔드 소스, 로그, Git 및 SQLite에 저장하지 않습니다.
- AI 응답은 Structured Outputs 스키마와 Rust 도메인 규칙으로 검증하며, 사용자 승인 후에만 일정에 반영합니다.

## Roadmap

| Status | Milestone |
| --- | --- |
| 설계 완료 | 핵심 UI 및 시스템 아키텍처 초안 |
| 구현 | Tauri 프로젝트 초기화 및 React–Rust IPC |
| 구현 | SQLite 마이그레이션 및 일정·할 일 CRUD |
| 구현 | 일간 목록 및 주간 캘린더 |
| 구현 | 전역 단축키 및 Quick Capture |
| 구현 | 자연어 일정 초안 및 확인 흐름 |
| 구현 | 시스템 트레이, 리마인더 및 매일·매주 반복 일정 |
| 검증 | Windows 로그인 자동 실행, 설치본 예약 알림 |
| 예정 | 장기 실사용 테스트 및 GitHub Releases 배포 |

---

Developed for a simpler way to manage time.
