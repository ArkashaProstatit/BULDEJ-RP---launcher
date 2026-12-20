!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "Добро пожаловать в BULDEJ ROLE PLAY"
  !define MUI_WELCOMEPAGE_TEXT "Мастер установки лаунчера BULDEJ ROLE PLAY.$\r$\n$\r$\nЗакройте работающие копии лаунчера перед продолжением.$\r$\n$\r$\nНажмите «Далее», чтобы выбрать папку установки."
  !insertmacro MUI_PAGE_WELCOME
!macroend

!macro customUnWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "Удаление BULDEJ ROLE PLAY"
  !define MUI_WELCOMEPAGE_TEXT "Мастер удаления лаунчера BULDEJ ROLE PLAY.$\r$\n$\r$\nПользовательские настройки лаунчера будут сохранены."
  !insertmacro MUI_UNPAGE_WELCOME
!macroend
