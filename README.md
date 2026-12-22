# Tact

> A lightweight, local-first desktop utility for AI-powered scheduling and task management.

Tact는 일정 관리에 드는 수고를 줄이기 위해 만드는 Windows 데스크톱 유틸리티입니다.
앱을 열고 복잡한 양식을 채우는 대신, 자연어로 할 일이나 일정을 입력하고 확인한 뒤 바로 등록할 수 있는 작업 환경을 목표로 합니다.

**현재 상태: MVP 설계 및 개발 준비 중** — 아래 기능과 아키텍처는 구현 목표이며, 아직 모두 동작하는 기능은 아닙니다.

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

## Tech Stack

| Area | Technology |
| --- | --- |
| Desktop application | Tauri 2 |
| Frontend | React, TypeScript, Vite |
| Styling & state management | Tailwind CSS, Zustand (예정) |
| Core application | Rust |
| Local database | SQLite |
| AI integration | OpenAI API |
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

초기 프로젝트 디렉터리 설계안입니다. 개발 과정에서 변경될 수 있습니다.

```text
tact/
├── src/
│   ├── components/         # 공통 UI 컴포넌트
│   ├── features/
│   │   ├── calendar/
│   │   ├── tasks/
│   │   ├── chat/
│   │   └── quick-capture/
│   ├── pages/
│   ├── stores/
│   ├── lib/                 # Tauri IPC 연동
│   └── types/
├── src-tauri/
│   ├── src/
│   │   ├── main.rs
│   │   ├── lib.rs
│   │   ├── commands/        # IPC 진입점
│   │   ├── domain/          # 도메인 모델과 규칙
│   │   ├── services/        # 애플리케이션 로직
│   │   ├── repository/      # 데이터 접근 계층
│   │   ├── infrastructure/  # SQLite 및 외부 API
│   │   ├── system/          # 시스템 트레이, 알림, 단축키
│   │   ├── state.rs
│   │   └── error.rs
│   ├── migrations/
│   ├── capabilities/
│   ├── Cargo.toml
│   └── tauri.conf.json
├── package.json
└── README.md
```

## Getting Started

Windows 개발 환경을 기준으로 합니다. 소스 코드와 Tauri 프로젝트가 준비된 이후 아래 명령을 사용할 수 있습니다.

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
- AI 기능 사용 시 필요한 요청 내용만 외부 API로 전송하도록 설계합니다. AI 기능에는 인터넷 연결이 필요합니다.
- API 키는 프론트엔드 코드, 로그, Git 저장소에 포함하지 않습니다. 운영체제의 자격 증명 저장소 사용을 검토합니다.
- AI 응답은 신뢰할 수 없는 입력으로 취급하며, 구조와 값 검증 후 사용자 승인으로만 일정에 반영합니다.

## Roadmap

| Status | Milestone |
| --- | --- |
| 설계 완료 | 핵심 UI 및 시스템 아키텍처 초안 |
| 예정 | Tauri 프로젝트 초기화 및 React–Rust IPC |
| 예정 | SQLite 마이그레이션 및 일정·할 일 CRUD |
| 예정 | 일간 목록 및 주간 캘린더 |
| 예정 | 전역 단축키 및 Quick Capture |
| 예정 | 자연어 일정 초안 및 확인 흐름 |
| 예정 | 시스템 트레이, 리마인더 및 반복 일정 |
| 예정 | 실사용 테스트 및 Windows 설치 파일 배포 |

---

Developed for a simpler way to manage time.
