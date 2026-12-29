# Changelog

## [0.3.3](https://github.com/Jubstaaa/iconstate/compare/v0.3.2...v0.3.3) (2026-12-29)


### Fixed

* **deps:** update non-major dependencies ([#146](https://github.com/Jubstaaa/iconstate/issues/146)) ([3770da9](https://github.com/Jubstaaa/iconstate/commit/3770da97ae6a69781559d4fb5485b4afd6602150))

## [0.3.2](https://github.com/Jubstaaa/iconstate/compare/v0.3.1...v0.3.2) (2026-12-18)


### Fixed

* **device:** send setIconState in binary and wait for a reply ([#138](https://github.com/Jubstaaa/iconstate/issues/138)) ([5ea6204](https://github.com/Jubstaaa/iconstate/commit/5ea6204bc070e87f217740a7d768c57057c2a33c))
* **write:** detect unchanged layouts after apply and restore ([#139](https://github.com/Jubstaaa/iconstate/issues/139)) ([5badde6](https://github.com/Jubstaaa/iconstate/commit/5badde621900de385fab2ccd9f6a2387575877ce))

## [0.3.1](https://github.com/Jubstaaa/iconstate/compare/v0.3.0...v0.3.1) (2026-12-13)


### Fixed

* check a restore like an apply and read it back ([#113](https://github.com/Jubstaaa/iconstate/issues/113)) ([a46849b](https://github.com/Jubstaaa/iconstate/commit/a46849b068fdf97e6346c818a5cc28588920e194))
* refuse a second write to the phone while one is running ([#115](https://github.com/Jubstaaa/iconstate/issues/115)) ([0f60072](https://github.com/Jubstaaa/iconstate/commit/0f60072c1b0db31179884b7669731020e531421b))
* write the phone's own plist values back instead of a JSON copy ([#110](https://github.com/Jubstaaa/iconstate/issues/110)) ([9089578](https://github.com/Jubstaaa/iconstate/commit/9089578efb9aa912526dc7457f233958aeadd37f))

## [0.3.0](https://github.com/Jubstaaa/iconstate/compare/v0.2.0...v0.3.0) (2026-12-11)


### New

* run local development in Docker ([#93](https://github.com/Jubstaaa/iconstate/issues/93)) ([4cbe48f](https://github.com/Jubstaaa/iconstate/commit/4cbe48f9394135a0a9937c1d9054e1f9b4169d1f))


### Fixed

* add a CSP, gate releases on CI and narrow the window permissions ([#103](https://github.com/Jubstaaa/iconstate/issues/103)) ([a395989](https://github.com/Jubstaaa/iconstate/commit/a3959899ececbd411eafa1bb72f7721d6cdae28e))

## [0.2.0](https://github.com/Jubstaaa/iconstate/compare/v0.1.5...v0.2.0) (2026-12-07)


### New

* opt-in error reports ([#72](https://github.com/Jubstaaa/iconstate/issues/72)) ([6a7da89](https://github.com/Jubstaaa/iconstate/commit/6a7da893fed0f747df945c0da9063fb66606e278))


### Fixed

* **deps:** patch the cookie and url advisories ([#44](https://github.com/Jubstaaa/iconstate/issues/44)) ([9705aeb](https://github.com/Jubstaaa/iconstate/commit/9705aeb060f0a9a6cea3811f654dfe57f5a94483))
* **deps:** update serde_json for RUSTSEC-2026-0649 and RUSTSEC-2026-0650 ([#80](https://github.com/Jubstaaa/iconstate/issues/80)) ([5538fcd](https://github.com/Jubstaaa/iconstate/commit/5538fcd98d7efbb69f9153e5ee24f579a1b55b30))
* **release:** read the app version from package.json ([#88](https://github.com/Jubstaaa/iconstate/issues/88)) ([5e6cf50](https://github.com/Jubstaaa/iconstate/commit/5e6cf504c2638b6713df7ac5a7a35f96058bd51d))


### Changed

* import through @ aliases instead of ../../ ([#61](https://github.com/Jubstaaa/iconstate/issues/61)) ([20b6fdf](https://github.com/Jubstaaa/iconstate/commit/20b6fdfd144dd7d1a53087e48ca7707c58e1c8d7))
* move UI to shadcn/ui ([#81](https://github.com/Jubstaaa/iconstate/issues/81)) ([19d5427](https://github.com/Jubstaaa/iconstate/commit/19d542711c3fe7de257c24ed608fa682a5d40ce8))
* parse the command line with clap, write files atomically, split device.rs ([#55](https://github.com/Jubstaaa/iconstate/issues/55)) ([5e6d544](https://github.com/Jubstaaa/iconstate/commit/5e6d544b2d8a2943f306051ae36b664e2baf1ab5))
* split editor components, reducer and progress narration ([#59](https://github.com/Jubstaaa/iconstate/issues/59)) ([54b7791](https://github.com/Jubstaaa/iconstate/commit/54b779148dda10e9fe4b6056d2802cb7378cdaf0))
