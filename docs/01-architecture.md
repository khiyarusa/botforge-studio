# معماری

```text
Block Editor (React + TypeScript + customized Blockly)
        -> Project IR (versioned JSON AST, typed sockets)
        -> Validator (Rust core) -> Simulator / Debugger
        -> Database Designer (visual ERD)
        -> Python generator (aiogram) | TypeScript generator (grammY) | Rust generator (teloxide)
Tauri 2 shell + Rust core: files, validation, codegen, packaging
```

- فایل پروژه `.botforge` نسخه‌دار است و مهاجرت بین نسخه‌ها دارد.
- هر بلوک سوکت تایپ‌دار و شناسه پایدار دارد.
- تولیدکننده‌ها فقط IR می‌خوانند تا رفتار سه خروجی یکی بماند.
- خروجی شامل کد تمیز، تست با تلگرام فرضی، README فارسی/انگلیسی، .env.example و اسکریپت اجرا است.
