# සම්පත් බේකරිය — Label Studio (PWA)

A4 ප්‍රමාණයට ගාණට සකස් කළ හැකි, මිල / දින / කාණ්ඩ අංකය / අඩංගු ද්‍රව්‍ය වෙනස් කළ හැකි, **Unique EAN-13 & Code 128 බාර්කෝඩ්** සහිත **PWA Web App** එකකි.

## ප්‍රධාන පහසුකම්
- **පෙර-ඇතුළත් කළ නිෂ්පාදන**:
  - **සව් බොරුවා** (`Batch: 0005`, `Rs. 120`, `Reg: ගා/7/8536`)
  - **ඥානකතා** (`Batch: 0004`, `Pieces: 05`, `Rs. 120`, `Reg: ගා/7/8536`)
  - අලුත් නිෂ්පාදන කැමති ගණනක් එකතු කිරීමේ, පිටපත් කිරීමේ හා මැකීමේ හැකියාව.
- **Unique Barcode System**:
  - සෑම නිෂ්පාදනයකටම වෙනස් **EAN-13** (FoodCity / Supermarket standard) හෝ **Code 128** බාර්කෝඩ් එකක්.
  - අවශ්‍ය නම් A4 කොළයේ **හැම ලේබලයකටම වෙනස් serial barcode** එකක් දැමීමේ toggle එක.
  - Duplicate barcode තිබේ නම් ස්වයංක්‍රීය අනතුරු ඇඟවීම.
- **A4 Print Presets**:
  - `2 × 7` = **14 Labels / A4** (බාර්කෝඩ් scan කිරීමට හොඳම ප්‍රමාණය)
  - `2 × 8` = **16 Labels / A4** (පරණ ප්‍රමාණයට සමාන)
  - `2 × 6` = **12 Labels / A4** (ලොකු ලේබල්)
  - **Mix Mode**: එකම A4 කොළයේ නිෂ්පාදන කිහිපයක් එකට print කිරීම.
- **Print Themes**:
  - **Color** (සුදු කොළයට print කිරීමට)
  - **High-Contrast B&W** (තැඹිලි / පාට කොළයට print කිරීමට)
  - **Amber / Kraft Look**
- **PDF Export**:
  - `PDF බාගන්න` click කර කෙලින්ම A4 `.pdf` file එක download කරගත හැක (offline වැඩ කරයි!).
  - `Print A4` click කර 100% vector quality එකෙන් print කිරීමට හෝ `Save as PDF` කිරීමට හැක.
- **Offline PWA + Auto-Save**:
  - සෑම වෙනසක්ම `localStorage` හි ස්වයංක්‍රීයව save වේ.
  - `Backup (.json)` / `Restore (.json)` පහසුකම.

## GitHub Pages හි Host කරන ආකාරය
1. මෙම folder එකේ සියලුම files GitHub repository එකට upload / push කරන්න (`main` branch).
2. GitHub repo එකේ **Settings → Pages** වෙත යන්න.
3. **Source**: `Deploy from a branch`, **Branch**: `main` / `(root)` තෝරා **Save** click කරන්න.
4. මිනිත්තු 1–2 කින් `https://<username>.github.io/<repo-name>/` ඔස්සේ app එක live වේ!
5. Phone හෝ Computer browser එකෙන් open කර **Install App** click කර PWA app එක install කරගන්න.

## FoodCity / Supermarket Barcode සටහන
දැනට ඇතුළත් කර ඇති බාර්කෝඩ් අංක (`4798536xxxxx`) අභ්‍යන්තර / demo **EAN-13** ආකෘතියෙන් (Sri Lanka `479` prefix + real Mod-10 check digit) ස්වයංක්‍රීයව සෑදේ. Cargills FoodCity / Keells / Arpico වැනි ප්‍රධාන සුපර්මාර්කට් ජාලවලට නිල වශයෙන් භාණ්ඩ ලබා දෙන විට **GS1 Sri Lanka** මගින් ලැබෙන නිල EAN-13 අංක **බාර්කෝඩ්** tab එකේ type කර save කරන්න.

## Print කිරීමේදී සැලකිය යුතු කරුණු
- Paper size: **A4** (`210 × 297 mm`)
- Scale: **100% (Actual size)**
- Margins: **None**
