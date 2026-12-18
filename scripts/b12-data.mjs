// Dữ liệu Bài 1–2, soạn tay từ slide pptx (không có bản tóm tắt buổi học).
// Pinyin đã chỉnh lại theo slide (sửa chỗ dính chữ, sai thanh). Bản dịch tiếng Việt do Claude dịch.
// Chạy: node scripts/b12-data.mjs  → ghi src/data/sessions/b1-1.json … b2-2.json
import fs from 'node:fs'
import path from 'node:path'

const outDir = path.resolve('src', 'data', 'sessions')
const hash = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36) }
const V = (hanzi, pinyin, vi, colloc) => ({ hanzi, pinyin, vi, colloc: colloc.map(([h, p]) => ({ hanzi: h, pinyin: p, star: false })) })
const S = (hanzi, pinyin, vi, extra = {}) => ({ hanzi, pinyin, vi, ...extra })

function build(meta, { vocab, examples, structures, groups, dialogues, notes, patterns = [] }) {
  const sentences = []
  const add = (x, word, group) => {
    const hl = x.hl ?? (word && x.hanzi.includes(word) ? [word] : [])
    const s = { id: 's-' + hash(x.hanzi), hanzi: x.hanzi, pinyin: x.pinyin, vi: x.vi, hl, word: word ?? null, group }
    if (!sentences.some((y) => y.id === s.id)) sentences.push(s)
    return s.id
  }
  for (const [word, list] of Object.entries(examples)) for (const x of list) add(x, word, 'Câu ví dụ')
  const structs = structures.map((g) => ({
    id: 'g-' + hash(g.pattern), pattern: g.pattern, pinyin: g.pinyin, meaning: g.meaning, notes: g.notes ?? [], tables: [],
    examples: g.examples.map((x) => add({ ...x, hl: x.hl ?? g.hl }, null, 'Cấu trúc')),
  }))
  for (const [group, list] of Object.entries(groups)) for (const x of list) add(x, null, group)
  return {
    ...meta, vocab, extra: [], sentences, structures: structs, patterns, notes, comparisons: [],
    dialogues: dialogues.map((d) => ({ title: d.title, lines: d.lines.map(([who, hanzi, pinyin, vi]) => ({ who, hanzi, pinyin, vi, hl: [] })) })),
  }
}

const B1 = { lesson: 1, title: '幸会幸会', titlePinyin: 'Xìnghuì xìnghuì', titleVi: 'Rất hân hạnh được làm quen', source: 'pptx' }
const B2 = { lesson: 2, title: '参观工厂', titlePinyin: 'Cānguān gōngchǎng', titleVi: 'Tham quan nhà máy', source: 'pptx' }

const sessions = [
  build({ ...B1, id: 'b1-1', session: 1, date: '', topic: 'mở đầu cuộc gọi thương mại: chào hỏi, giới thiệu tên, công ty và mảng phụ trách' }, {
    vocab: [
      V('商务', 'shāngwù', 'thương mại', [['商务沟通', 'shāngwù gōutōng'], ['商务合作', 'shāngwù hézuò']]),
      V('客户', 'kèhù', 'khách hàng', [['联系客户', 'liánxì kèhù'], ['拜访客户', 'bàifǎng kèhù']]),
      V('业务', 'yèwù', 'nghiệp vụ, mảng kinh doanh', [['负责A（的）业务', 'fùzé A (de) yèwù'], ['业务范围', 'yèwù fànwéi']]),
      V('合作', 'hézuò', 'hợp tác', [['洽谈合作', 'qiàtán hézuò'], ['合作意向', 'hézuò yìxiàng']]),
      V('负责', 'fùzé', 'phụ trách', [['负责采购', 'fùzé cǎigòu'], ['负责销售', 'fùzé xiāoshòu']]),
      V('联系', 'liánxì', 'liên hệ', [['保持联系', 'bǎochí liánxì'], ['联系对方', 'liánxì duìfāng']]),
      V('对接', 'duìjiē', 'kết nối, trao đổi, phối hợp', [['对接业务', 'duìjiē yèwù'], ['对接人员', 'duìjiē rényuán']]),
    ],
    examples: {
      商务: [
        S('在跨国贸易中，良好的商务沟通能力能帮助我们快速建立信任。', 'Zài kuàguó màoyì zhōng, liánghǎo de shāngwù gōutōng nénglì néng bāngzhù wǒmen kuàisù jiànlì xìnrèn.', 'Trong thương mại xuyên quốc gia, khả năng giao tiếp thương mại tốt giúp chúng ta nhanh chóng tạo dựng lòng tin.'),
        S('我们两家公司在展会上达成了初步的商务合作意向。', 'Wǒmen liǎng jiā gōngsī zài zhǎnhuì shang dáchéng le chūbù de shāngwù hézuò yìxiàng.', 'Hai công ty chúng tôi đã đạt được ý định hợp tác thương mại bước đầu tại hội chợ.'),
        S('这家公司专门从事国际商务往来。', 'Zhè jiā gōngsī zhuānmén cóngshì guójì shāngwù wǎnglái.', 'Công ty này chuyên làm về giao dịch thương mại quốc tế.'),
      ],
      客户: [
        S('我今天需要打电话联系客户，推介我们新到货的越南干果。', 'Wǒ jīntiān xūyào dǎ diànhuà liánxì kèhù, tuījiè wǒmen xīn dàohuò de Yuènán gānguǒ.', 'Hôm nay tôi cần gọi điện liên hệ khách hàng để giới thiệu lô hạt khô Việt Nam mới về.'),
        S('定期拜访客户是销售人员维持长期合作关系的重要工作。', 'Dìngqī bàifǎng kèhù shì xiāoshòu rényuán wéichí chángqī hézuò guānxì de zhòngyào gōngzuò.', 'Thăm khách hàng định kỳ là việc quan trọng để nhân viên bán hàng duy trì quan hệ hợp tác lâu dài.'),
        S('感谢老客户的信任与支持，每一次回购都是对我最大的肯定。', 'Gǎnxiè lǎo kèhù de xìnrèn yǔ zhīchí, měi yí cì huígòu dōu shì duì wǒ zuì dà de kěndìng.', 'Cảm ơn khách hàng cũ đã tin tưởng và ủng hộ, mỗi lần mua lại là sự ghi nhận lớn nhất đối với tôi.'),
      ],
      业务: [
        S('我在公司主要负责大米出口与批发的业务。', 'Wǒ zài gōngsī zhǔyào fùzé dàmǐ chūkǒu yǔ pīfā de yèwù.', 'Ở công ty tôi chủ yếu phụ trách mảng xuất khẩu và bán buôn gạo.'),
        S('随着公司规模扩大，我们的业务范围已经拓展到了华南地区。', 'Suízhe gōngsī guīmó kuòdà, wǒmen de yèwù fànwéi yǐjīng tuòzhǎn dào le Huánán dìqū.', 'Cùng với việc công ty mở rộng quy mô, phạm vi kinh doanh của chúng tôi đã mở rộng tới khu vực Hoa Nam.'),
        S('张经理的业务能力非常突出，这个月接到了好几个大订单。', 'Zhāng jīnglǐ de yèwù nénglì fēicháng tūchū, zhège yuè jiēdào le hǎo jǐ ge dà dìngdān.', 'Năng lực nghiệp vụ của giám đốc Trương rất nổi bật, tháng này đã nhận được mấy đơn hàng lớn.'),
      ],
      合作: [
        S('我们非常希望能与贵公司洽谈合作，讨论大米采购细节。', 'Wǒmen fēicháng xīwàng néng yǔ guì gōngsī qiàtán hézuò, tǎolùn dàmǐ cǎigòu xìjié.', 'Chúng tôi rất mong được trao đổi hợp tác với quý công ty, bàn về chi tiết thu mua gạo.'),
        S('经过洽谈，双方初步达成了合作意向。', 'Jīngguò qiàtán, shuāngfāng chūbù dáchéng le hézuò yìxiàng.', 'Sau khi trao đổi, hai bên đã đạt được ý định hợp tác bước đầu.'),
        S('感谢贵公司的信任，预祝我们这次合作顺顺利利！', 'Gǎnxiè guì gōngsī de xìnrèn, yùzhù wǒmen zhè cì hézuò shùnshùnlìlì!', 'Cảm ơn sự tin tưởng của quý công ty, chúc lần hợp tác này của chúng ta thuận buồm xuôi gió!'),
      ],
      负责: [
        S('请问贵公司哪位同事负责采购？我想跟他介绍一下我们的服装代工。', 'Qǐngwèn guì gōngsī nǎ wèi tóngshì fùzé cǎigòu? Wǒ xiǎng gēn tā jièshào yíxià wǒmen de fúzhuāng dàigōng.', 'Xin hỏi đồng nghiệp nào bên quý công ty phụ trách thu mua? Tôi muốn giới thiệu với anh ấy dịch vụ gia công may mặc của chúng tôi.'),
        S('我是阿美，在公司主要负责销售，专门对接中国市场。', 'Wǒ shì Āměi, zài gōngsī zhǔyào fùzé xiāoshòu, zhuānmén duìjiē Zhōngguó shìchǎng.', 'Tôi là A Mỹ, ở công ty chủ yếu phụ trách bán hàng, chuyên làm việc với thị trường Trung Quốc.'),
        S('他对自己的工作非常负责，每天都尽心尽力地完成任务。', 'Tā duì zìjǐ de gōngzuò fēicháng fùzé, měitiān dōu jìnxīn jìnlì de wánchéng rènwù.', 'Anh ấy rất có trách nhiệm với công việc, ngày nào cũng tận tâm tận lực hoàn thành nhiệm vụ.'),
      ],
      联系: [
        S('这次联系您，是想跟您了解一下下季度的服装采购计划。', 'Zhè cì liánxì nín, shì xiǎng gēn nín liǎojiě yíxià xià jìdù de fúzhuāng cǎigòu jìhuà.', 'Lần này liên hệ anh/chị là muốn tìm hiểu kế hoạch thu mua quần áo quý sau.'),
        S('我会主动联系对方，确认明天商务会谈的具体时间。', 'Wǒ huì zhǔdòng liánxì duìfāng, quèrèn míngtiān shāngwù huìtán de jùtǐ shíjiān.', 'Tôi sẽ chủ động liên hệ bên kia để xác nhận thời gian cụ thể của buổi đàm phán thương mại ngày mai.'),
        S('双方业务对接人员需要保持联系，以及时沟通生产进度。', 'Shuāngfāng yèwù duìjiē rényuán xūyào bǎochí liánxì, yǐ jíshí gōutōng shēngchǎn jìndù.', 'Nhân viên phụ trách kết nối của hai bên cần giữ liên lạc để kịp thời trao đổi tiến độ sản xuất.'),
      ],
      对接: [
        S('我是负责跟贵公司对接业务的人员，我叫阿明。', 'Wǒ shì fùzé gēn guì gōngsī duìjiē yèwù de rényuán, wǒ jiào Āmíng.', 'Tôi là người phụ trách làm việc với quý công ty, tôi tên là A Minh.'),
        S('请问这个代工项目的具体细节由哪位对接人员负责？', 'Qǐngwèn zhège dàigōng xiàngmù de jùtǐ xìjié yóu nǎ wèi duìjiē rényuán fùzé?', 'Xin hỏi chi tiết cụ thể của dự án gia công này do người phụ trách kết nối nào đảm nhiệm?'),
        S('两家公司团队需要做好对接，确保订单按时交货。', 'Liǎng jiā gōngsī tuánduì xūyào zuòhǎo duìjiē, quèbǎo dìngdān ànshí jiāohuò.', 'Đội ngũ hai công ty cần phối hợp tốt để đảm bảo đơn hàng giao đúng hạn.'),
      ],
    },
    structures: [
      {
        pattern: '想 / 希望 + nội dung', pinyin: 'xiǎng / xīwàng + …', meaning: 'muốn / mong muốn làm việc gì (nêu mong muốn trao đổi, hợp tác)',
        notes: ['**想** (xiǎng): giới thiệu sản phẩm hoặc đề xuất việc muốn làm.', '**希望** (xīwàng): bày tỏ mong muốn, cơ hội hợp tác.'], hl: ['想', '希望'],
        examples: [
          S('我们想跟贵公司介绍一下这种优质大米。', 'Wǒmen xiǎng gēn guì gōngsī jièshào yíxià zhè zhǒng yōuzhì dàmǐ.', 'Chúng tôi muốn giới thiệu với quý công ty loại gạo chất lượng cao này.'),
          S('您好！我们希望与贵公司洽谈服装代工合作。', 'Nín hǎo! Wǒmen xīwàng yǔ guì gōngsī qiàtán fúzhuāng dàigōng hézuò.', 'Xin chào! Chúng tôi mong được trao đổi hợp tác gia công may mặc với quý công ty.'),
          S('下周我们希望能有机会来拜访贵公司采购部。', 'Xià zhōu wǒmen xīwàng néng yǒu jīhuì lái bàifǎng guì gōngsī cǎigòubù.', 'Tuần sau chúng tôi mong có cơ hội đến thăm phòng thu mua của quý công ty.'),
        ],
      },
      {
        pattern: '负责 + lĩnh vực / công việc', pinyin: 'fùzé + …', meaning: 'phụ trách mảng / công việc gì (giới thiệu mảng phụ trách)',
        notes: ['Ai? Người / bộ phận phụ trách. Làm gì? Lĩnh vực, khách hàng hoặc công việc cụ thể.'], hl: ['负责'],
        examples: [
          S('我在越南A公司主要负责水果出口业务。', 'Wǒ zài Yuènán A gōngsī zhǔyào fùzé shuǐguǒ chūkǒu yèwù.', 'Tôi chủ yếu phụ trách mảng xuất khẩu trái cây ở công ty A Việt Nam.'),
          S('我是张经理，在百果园集团主要负责东南亚采购。', 'Wǒ shì Zhāng jīnglǐ, zài Bǎiguǒyuán jítuán zhǔyào fùzé Dōngnányà cǎigòu.', 'Tôi là giám đốc Trương, ở tập đoàn Bách Quả Viên chủ yếu phụ trách thu mua khu vực Đông Nam Á.'),
          S('我负责跟贵公司的业务对接与售后服务。', 'Wǒ fùzé gēn guì gōngsī de yèwù duìjiē yǔ shòuhòu fúwù.', 'Tôi phụ trách kết nối nghiệp vụ và dịch vụ hậu mãi với quý công ty.'),
        ],
      },
    ],
    groups: {
      'Đối chiếu: hai cách mở đầu': [
        S('我是做纺织销售的，你们买不买布？', 'Wǒ shì zuò fǎngzhī xiāoshòu de, nǐmen mǎi bu mǎi bù?', 'Cách A (không nên): Tôi làm bán hàng dệt may, các anh có mua vải không?'),
        S('您好！请问是广东和泰纺织科技有限公司的张经理吗？我是越南越泰公司的阿明。', 'Nín hǎo! Qǐngwèn shì Guǎngdōng Hétài fǎngzhī kējì yǒuxiàn gōngsī de Zhāng jīnglǐ ma? Wǒ shì Yuènán Yuètài gōngsī de Āmíng.', 'Cách B (nên): Xin chào! Xin hỏi có phải giám đốc Trương của công ty TNHH công nghệ dệt Hòa Thái Quảng Đông không ạ? Tôi là A Minh của công ty Việt Thái, Việt Nam.'),
      ],
      'Nghe & đáp': [
        S('阿明在明发公司主要负责什么业务？', 'Āmíng zài Míngfā gōngsī zhǔyào fùzé shénme yèwù?', 'A Minh ở công ty Minh Phát chủ yếu phụ trách mảng gì?'),
        S('他主要负责热带水果出口业务。', 'Tā zhǔyào fùzé rèdài shuǐguǒ chūkǒu yèwù.', 'Anh ấy chủ yếu phụ trách mảng xuất khẩu trái cây nhiệt đới.'),
        S('阿明这次打电话给王经理的目的是什么？', 'Āmíng zhè cì dǎ diànhuà gěi Wáng jīnglǐ de mùdì shì shénme?', 'Lần này A Minh gọi cho giám đốc Vương với mục đích gì?'),
        S('他希望洽谈榴莲供应合作。', 'Tā xīwàng qiàtán liúlián gōngyìng hézuò.', 'Anh ấy mong được trao đổi hợp tác cung ứng sầu riêng.'),
        S('他介绍了姓名、公司和负责的业务。', 'Tā jièshào le xìngmíng, gōngsī hé fùzé de yèwù.', 'Anh ấy giới thiệu họ tên, công ty và mảng mình phụ trách.'),
        S('王经理马上要开会，不方便继续谈，但同意接收资料。', 'Wáng jīnglǐ mǎshàng yào kāihuì, bù fāngbiàn jìxù tán, dàn tóngyì jiēshōu zīliào.', 'Giám đốc Vương sắp họp, không tiện nói tiếp, nhưng đồng ý nhận tài liệu.'),
      ],
      'Thẻ biến số': [
        S('请您在三十秒内说一下重点。', 'Qǐng nín zài sānshí miǎo nèi shuō yíxià zhòngdiǎn.', 'Mời anh/chị nói ý chính trong vòng 30 giây.'),
      ],
    },
    dialogues: [{
      title: 'Hội thoại: 阿明 và 王经理', lines: [
        ['A · 阿明', '您好！请问是海天贸易公司的王经理吗？', 'Nín hǎo! Qǐngwèn shì Hǎitiān màoyì gōngsī de Wáng jīnglǐ ma?', 'Xin chào! Xin hỏi có phải giám đốc Vương của công ty thương mại Hải Thiên không ạ?'],
        ['B · 王经理', '我是王经理。请问您是哪位？', 'Wǒ shì Wáng jīnglǐ. Qǐngwèn nín shì nǎ wèi?', 'Tôi là giám đốc Vương. Xin hỏi anh là ai?'],
        ['A · 阿明', '王经理您好！我是越南明发农产公司的阿明。我们在越南主要负责热带水果出口业务。', 'Wáng jīnglǐ nín hǎo! Wǒ shì Yuènán Míngfā nóngchǎn gōngsī de Āmíng. Wǒmen zài Yuènán zhǔyào fùzé rèdài shuǐguǒ chūkǒu yèwù.', 'Chào giám đốc Vương! Tôi là A Minh của công ty nông sản Minh Phát, Việt Nam. Ở Việt Nam chúng tôi chủ yếu làm mảng xuất khẩu trái cây nhiệt đới.'],
        ['B · 王经理', '明发公司啊。请问有什么事吗？', 'Míngfā gōngsī a. Qǐngwèn yǒu shénme shì ma?', 'Công ty Minh Phát à. Xin hỏi có việc gì không?'],
        ['A · 阿明', '这次联系您，是听说贵公司最近有一批鲜果采购的需求，我们希望与贵公司洽谈一下榴莲供应合作。请问您现在方便吗？', 'Zhè cì liánxì nín, shì tīngshuō guì gōngsī zuìjìn yǒu yì pī xiānguǒ cǎigòu de xūqiú, wǒmen xīwàng yǔ guì gōngsī qiàtán yíxià liúlián gōngyìng hézuò. Qǐngwèn nín xiànzài fāngbiàn ma?', 'Lần này liên hệ anh là vì nghe nói quý công ty gần đây có nhu cầu thu mua một lô trái cây tươi, chúng tôi mong được trao đổi hợp tác cung ứng sầu riêng. Bây giờ anh có tiện không ạ?'],
        ['B · 王经理', '我现在正要进车间开会，恐怕不太方便。', 'Wǒ xiànzài zhèng yào jìn chējiān kāihuì, kǒngpà bú tài fāngbiàn.', 'Bây giờ tôi đang chuẩn bị vào xưởng họp, e là không tiện lắm.'],
        ['A · 阿明', '好的，那我不打扰您开会了。我稍后把我们公司的产品目录和报价发到您邮箱，您先看看。', 'Hǎo de, nà wǒ bù dǎrǎo nín kāihuì le. Wǒ shāohòu bǎ wǒmen gōngsī de chǎnpǐn mùlù hé bàojià fā dào nín yóuxiāng, nín xiān kànkan.', 'Vâng, vậy tôi không làm phiền anh họp nữa. Lát nữa tôi sẽ gửi catalogue và báo giá của công ty vào email của anh, anh xem trước ạ.'],
        ['B · 王经理', '好的，行。发我微信也可以。', 'Hǎo de, xíng. Fā wǒ Wēixìn yě kěyǐ.', 'Được, được. Gửi qua WeChat cho tôi cũng được.'],
        ['A · 阿明', '好的，谢谢您，祝您工作顺利！再见！', 'Hǎo de, xièxie nín, zhù nín gōngzuò shùnlì! Zàijiàn!', 'Vâng, cảm ơn anh, chúc anh công việc thuận lợi! Tạm biệt!'],
        ['B · 王经理', '再见！', 'Zàijiàn!', 'Tạm biệt!'],
      ],
    }],
    notes: [
      '**Mở đầu đúng cách** (slide Đối chiếu): đừng đi thẳng vào bán hàng. Chào hỏi lịch sự, **xác nhận người nghe** (请问是……吗？) rồi **giới thiệu bản thân**.',
      '**Chốt P1 – 01**: nêu **tên, công ty và mảng phụ trách** ngay khi giới thiệu.',
      '**Chốt P1 – 02**: nói rõ **mong muốn trao đổi hoặc hợp tác** (想 / 希望……).',
      '**Chốt P1 – 03**: khách đang bận thì **tôn trọng thời gian** và kết thúc phù hợp.',
      '**Đầu ra**: thực hiện cuộc gọi Cold Call **45 giây**: tên, công ty, mảng phụ trách.',
      '*(Bài này chưa có bản tóm tắt buổi học. Nội dung lấy từ slide, bản dịch do Claude dịch.)*',
    ],
  }),

  build({ ...B1, id: 'b1-2', session: 2, date: '', topic: 'nêu lý do liên hệ và chốt bước tiếp theo (gửi tài liệu, hẹn lịch)' }, {
    vocab: [
      V('洽谈', 'qiàtán', 'trao đổi, bàn bạc, đàm phán (trang trọng)', [['洽谈业务', 'qiàtán yèwù'], ['洽谈合作', 'qiàtán hézuò']]),
      V('拜访', 'bàifǎng', 'thăm hỏi, đến thăm', [['拜访客户', 'bàifǎng kèhù'], ['专程拜访', 'zhuānchéng bàifǎng']]),
      V('沟通', 'gōutōng', 'trao đổi, giao tiếp, kết nối', [['商务沟通', 'shāngwù gōutōng'], ['保持沟通', 'bǎochí gōutōng']]),
      V('打扰', 'dǎrǎo', 'làm phiền', [['打扰一下', 'dǎrǎo yíxià'], ['不打扰您开会', 'bù dǎrǎo nín kāihuì']]),
      V('意向', 'yìxiàng', 'ý định, ý muốn, nguyện vọng', [['合作意向', 'hézuò yìxiàng'], ['表达了A的意向', 'biǎodá le A de yìxiàng']]),
      V('贵公司', 'guì gōngsī', 'quý công ty', [['拜访贵公司', 'bàifǎng guì gōngsī'], ['了解贵公司', 'liǎojiě guì gōngsī']]),
    ],
    examples: {
      洽谈: [
        S('我们非常欢迎贵公司代表团随时来我司洽谈业务。', 'Wǒmen fēicháng huānyíng guì gōngsī dàibiǎotuán suíshí lái wǒ sī qiàtán yèwù.', 'Chúng tôi rất hoan nghênh đoàn đại biểu quý công ty đến công ty chúng tôi trao đổi công việc bất cứ lúc nào.'),
        S('我计划下周飞往广州，当面与客户洽谈细节。', 'Wǒ jìhuà xià zhōu fēi wǎng Guǎngzhōu, dāngmiàn yǔ kèhù qiàtán xìjié.', 'Tôi dự định tuần sau bay sang Quảng Châu để bàn chi tiết trực tiếp với khách hàng.'),
        S('双方代表在会议室里洽谈合作，气氛非常融洽。', 'Shuāngfāng dàibiǎo zài huìyìshì li qiàtán hézuò, qìfēn fēicháng róngqià.', 'Đại diện hai bên trao đổi hợp tác trong phòng họp, không khí rất hòa hợp.'),
      ],
      拜访: [
        S('销售经理每周都要抽时间去拜访客户，了解最新需求。', 'Xiāoshòu jīnglǐ měi zhōu dōu yào chōu shíjiān qù bàifǎng kèhù, liǎojiě zuìxīn xūqiú.', 'Trưởng phòng kinh doanh tuần nào cũng dành thời gian đi thăm khách hàng để nắm nhu cầu mới nhất.'),
        S('拜访重要客户前，一定要准备好公司简介和产品目录。', 'Bàifǎng zhòngyào kèhù qián, yídìng yào zhǔnbèi hǎo gōngsī jiǎnjiè hé chǎnpǐn mùlù.', 'Trước khi thăm khách hàng quan trọng, nhất định phải chuẩn bị sẵn hồ sơ giới thiệu công ty và catalogue sản phẩm.'),
        S('下周三我将专程拜访贵公司，向您展示新研发的厨房用品。', 'Xià zhōusān wǒ jiāng zhuānchéng bàifǎng guì gōngsī, xiàng nín zhǎnshì xīn yánfā de chúfáng yòngpǐn.', 'Thứ tư tuần sau tôi sẽ đến thăm riêng quý công ty để giới thiệu với anh đồ dùng nhà bếp mới phát triển.'),
      ],
      沟通: [
        S('在生活中，我们时时刻刻都需要与他人进行沟通。', 'Zài shēnghuó zhōng, wǒmen shíshíkèkè dōu xūyào yǔ tārén jìnxíng gōutōng.', 'Trong cuộc sống, lúc nào chúng ta cũng cần giao tiếp với người khác.'),
        S('高效的商务沟通能够减少合作过程中的误会。', 'Gāoxiào de shāngwù gōutōng nénggòu jiǎnshǎo hézuò guòchéng zhōng de wùhuì.', 'Giao tiếp thương mại hiệu quả có thể giảm hiểu lầm trong quá trình hợp tác.'),
        S('我们需要与供应商保持沟通，确保原材料供应稳定。', 'Wǒmen xūyào yǔ gōngyìngshāng bǎochí gōutōng, quèbǎo yuáncáiliào gōngyìng wěndìng.', 'Chúng ta cần giữ liên lạc trao đổi với nhà cung ứng để đảm bảo nguồn nguyên liệu ổn định.'),
      ],
      打扰: [
        S('对不起，打扰了，请问能否占用您一点时间？', 'Duìbuqǐ, dǎrǎo le, qǐngwèn néngfǒu zhànyòng nín yìdiǎn shíjiān?', 'Xin lỗi đã làm phiền, xin hỏi có thể xin anh/chị một chút thời gian không?'),
        S('既然您现在正要进车间，那我不打扰您了，我们改天联系。', 'Jìrán nín xiànzài zhèng yào jìn chējiān, nà wǒ bù dǎrǎo nín le, wǒmen gǎitiān liánxì.', 'Anh đang chuẩn bị vào xưởng thì tôi không làm phiền nữa, hôm khác chúng ta liên lạc.'),
        S('抱歉打扰您的休息时间，有一件紧急采购事宜需要确认。', 'Bàoqiàn dǎrǎo nín de xiūxi shíjiān, yǒu yí jiàn jǐnjí cǎigòu shìyí xūyào quèrèn.', 'Xin lỗi đã làm phiền giờ nghỉ của anh, có một việc thu mua gấp cần xác nhận.'),
      ],
      意向: [
        S('如果在看了报价单后有合作意向，欢迎随时联系我。', 'Rúguǒ zài kàn le bàojiàdān hòu yǒu hézuò yìxiàng, huānyíng suíshí liánxì wǒ.', 'Nếu sau khi xem báo giá anh có ý định hợp tác, cứ liên hệ tôi bất cứ lúc nào.'),
        S('双方签署了合作意向书，为下一步签约打下了基础。', 'Shuāngfāng qiānshǔ le hézuò yìxiàngshū, wèi xià yí bù qiānyuē dǎxià le jīchǔ.', 'Hai bên đã ký biên bản ghi nhớ hợp tác, đặt nền móng cho bước ký hợp đồng tiếp theo.'),
        S('公司人力资源部向几位核心技术人员表达了续签长期劳动合同的意向。', 'Gōngsī rénlì zīyuán bù xiàng jǐ wèi héxīn jìshù rényuán biǎodá le xùqiān chángqī láodòng hétong de yìxiàng.', 'Phòng nhân sự công ty đã bày tỏ ý định ký tiếp hợp đồng lao động dài hạn với mấy nhân viên kỹ thuật nòng cốt.'),
      ],
      贵公司: [
        S('我们下周计划去拜访贵公司，希望能面对面交流。', 'Wǒmen xià zhōu jìhuà qù bàifǎng guì gōngsī, xīwàng néng miànduìmiàn jiāoliú.', 'Tuần sau chúng tôi dự định đến thăm quý công ty, mong được trao đổi trực tiếp.'),
        S('非常高兴能与贵公司建立长期稳定的贸易合作关系。', 'Fēicháng gāoxìng néng yǔ guì gōngsī jiànlì chángqī wěndìng de màoyì hézuò guānxì.', 'Rất vui được thiết lập quan hệ hợp tác thương mại lâu dài, ổn định với quý công ty.'),
        S('通过新闻报道，我们深入了解了贵公司在行业内的领先地位。', 'Tōngguò xīnwén bàodào, wǒmen shēnrù liǎojiě le guì gōngsī zài hángyè nèi de lǐngxiān dìwèi.', 'Qua tin tức, chúng tôi đã hiểu rõ vị thế dẫn đầu của quý công ty trong ngành.'),
      ],
    },
    structures: [{
      pattern: '这次联系您是想……', pinyin: 'zhè cì liánxì nín shì xiǎng…', meaning: 'Lần này liên hệ anh/chị là để… (nêu lý do liên hệ)',
      notes: ['**Lý do**: nói rõ mục đích lần liên hệ này.', '**Bước tiếp**: gửi tài liệu, hỏi nhu cầu hoặc hẹn gặp.'], hl: ['这次联系您是想'],
      examples: [
        S('这次联系您是想给您发送我们最新的服装报价单。', 'Zhè cì liánxì nín shì xiǎng gěi nín fāsòng wǒmen zuìxīn de fúzhuāng bàojiàdān.', 'Lần này liên hệ anh là để gửi anh bảng báo giá quần áo mới nhất của chúng tôi.'),
        S('这次联系您是想了解一下贵公司下季度的水果采购计划。', 'Zhè cì liánxì nín shì xiǎng liǎojiě yíxià guì gōngsī xià jìdù de shuǐguǒ cǎigòu jìhuà.', 'Lần này liên hệ anh là muốn tìm hiểu kế hoạch thu mua trái cây quý sau của quý công ty.'),
        S('这次联系您是想确认一下下周一当面拜访的具体时间。', 'Zhè cì liánxì nín shì xiǎng quèrèn yíxià xià zhōuyī dāngmiàn bàifǎng de jùtǐ shíjiān.', 'Lần này liên hệ anh là muốn xác nhận thời gian cụ thể buổi gặp trực tiếp thứ hai tuần sau.'),
      ],
    }],
    groups: {
      'Nghe & đáp': [
        S('王经理现在方便接电话吗？为什么？', 'Wáng jīnglǐ xiànzài fāngbiàn jiē diànhuà ma? Wèishénme?', 'Giám đốc Vương bây giờ có tiện nghe điện thoại không? Vì sao?'),
        S('不方便。他正要进车间开会。', 'Bù fāngbiàn. Tā zhèng yào jìn chējiān kāihuì.', 'Không tiện. Anh ấy đang chuẩn bị vào xưởng họp.'),
        S('阿明听到王经理不方便后是怎么处理的？', 'Āmíng tīngdào Wáng jīnglǐ bù fāngbiàn hòu shì zěnme chǔlǐ de?', 'Nghe giám đốc Vương nói không tiện, A Minh xử lý thế nào?'),
        S('阿明不再打扰，并提出稍后发送产品目录和报价。', 'Āmíng bú zài dǎrǎo, bìng tíchū shāohòu fāsòng chǎnpǐn mùlù hé bàojià.', 'A Minh không làm phiền nữa và đề xuất lát nữa gửi catalogue và báo giá.'),
        S('王经理建议阿明通过什么方式发送资料？', 'Wáng jīnglǐ jiànyì Āmíng tōngguò shénme fāngshì fāsòng zīliào?', 'Giám đốc Vương đề nghị A Minh gửi tài liệu qua cách nào?'),
        S('王经理建议通过微信发送资料。', 'Wáng jīnglǐ jiànyì tōngguò Wēixìn fāsòng zīliào.', 'Giám đốc Vương đề nghị gửi tài liệu qua WeChat.'),
      ],
      'Thẻ biến số': [
        S('我只用微信。您先发给我，我下午四点看。', 'Wǒ zhǐ yòng Wēixìn. Nín xiān fā gěi wǒ, wǒ xiàwǔ sì diǎn kàn.', 'Tôi chỉ dùng WeChat. Anh cứ gửi trước cho tôi, 4 giờ chiều tôi xem.'),
      ],
      'Tổng kết cả Bài 1': [
        S('您好！请问是……吗？', 'Nín hǎo! Qǐngwèn shì… ma?', '01 · Chào hỏi: Xin chào! Xin hỏi có phải là… không ạ?'),
        S('我是……，主要负责……', 'Wǒ shì…, zhǔyào fùzé…', '02 · Giới thiệu: Tôi là…, chủ yếu phụ trách…'),
        S('我稍后把资料发给您。谢谢您！', 'Wǒ shāohòu bǎ zīliào fā gěi nín. Xièxie nín!', '04 · Chốt bước tiếp: Lát nữa tôi gửi tài liệu cho anh. Cảm ơn anh!'),
      ],
    },
    dialogues: [{
      title: 'Hội thoại: chốt gửi tài liệu qua WeChat', lines: [
        ['A · 阿明', '我们了解到贵公司最近有一批鲜果采购的需求。这次联系您我们希望能与贵公司洽谈一下榴莲供应合作。请问您现在方便吗？', 'Wǒmen liǎojiě dào guì gōngsī zuìjìn yǒu yì pī xiānguǒ cǎigòu de xūqiú. Zhè cì liánxì nín wǒmen xīwàng néng yǔ guì gōngsī qiàtán yíxià liúlián gōngyìng hézuò. Qǐngwèn nín xiànzài fāngbiàn ma?', 'Chúng tôi được biết quý công ty gần đây có nhu cầu thu mua một lô trái cây tươi. Lần này liên hệ anh, chúng tôi mong được trao đổi hợp tác cung ứng sầu riêng. Bây giờ anh có tiện không ạ?'],
        ['B · 王经理', '我现在正要进车间开会，恐怕不太方便。', 'Wǒ xiànzài zhèng yào jìn chējiān kāihuì, kǒngpà bú tài fāngbiàn.', 'Bây giờ tôi đang chuẩn bị vào xưởng họp, e là không tiện lắm.'],
        ['A · 阿明', '好的，那我不打扰您开会。我稍后把我们公司的产品目录和报价发到您邮箱，您先看看。', 'Hǎo de, nà wǒ bù dǎrǎo nín kāihuì. Wǒ shāohòu bǎ wǒmen gōngsī de chǎnpǐn mùlù hé bàojià fā dào nín yóuxiāng, nín xiān kànkan.', 'Vâng, vậy tôi không làm phiền anh họp. Lát nữa tôi gửi catalogue và báo giá vào email của anh, anh xem trước ạ.'],
        ['B · 王经理', '行，你有我的微信了吗？有了可以发我微信。', 'Xíng, nǐ yǒu wǒ de Wēixìn le ma? Yǒu le kěyǐ fā wǒ Wēixìn.', 'Được, anh có WeChat của tôi chưa? Có rồi thì gửi qua WeChat cho tôi.'],
        ['A · 阿明', '您方便告诉我您的微信吗？', 'Nín fāngbiàn gàosu wǒ nín de Wēixìn ma?', 'Anh có tiện cho tôi WeChat của anh không ạ?'],
        ['B · 王经理', '我的微信号是1386651129。', 'Wǒ de Wēixìn hào shì yāo sān bā liù liù wǔ yāo yāo èr jiǔ.', 'Số WeChat của tôi là 1386651129.'],
        ['A · 阿明', '谢谢您，祝您工作顺利！再见！', 'Xièxie nín, zhù nín gōngzuò shùnlì! Zàijiàn!', 'Cảm ơn anh, chúc anh công việc thuận lợi! Tạm biệt!'],
        ['B · 王经理', '再见！', 'Zàijiàn!', 'Tạm biệt!'],
      ],
    }],
    notes: [
      '**Chốt P2 – 01**: nêu rõ **mục đích của cuộc gọi** (这次联系您是想……).',
      '**Chốt P2 – 02**: khách bận thì **xin phép gửi tài liệu** qua kênh phù hợp, dùng 不打扰您了.',
      '**Chốt P2 – 03**: **xác nhận thông tin liên hệ** và **thời điểm khách có thể xem** tài liệu.',
      '**Tổng kết Bài 1**: cuộc gọi có 4 bước: **chào hỏi → giới thiệu → nêu mục đích → chốt bước tiếp**.',
      '*(Bài này chưa có bản tóm tắt buổi học. Nội dung lấy từ slide, bản dịch do Claude dịch.)*',
    ],
  }),

  build({ ...B2, id: 'b2-1', session: 1, date: '', topic: 'giới thiệu ngành nghề, lĩnh vực kinh doanh chính, trụ sở và thời điểm thành lập' }, {
    vocab: [
      V('行业', 'hángyè', 'ngành nghề', [['相关行业', 'xiāngguān hángyè'], ['服装行业', 'fúzhuāng hángyè']]),
      V('主营', 'zhǔyíng', 'kinh doanh chính', [['主营业务', 'zhǔyíng yèwù'], ['主营产品', 'zhǔyíng chǎnpǐn']]),
      V('业务范围', 'yèwù fànwéi', 'phạm vi kinh doanh', [['拓展业务范围', 'tuòzhǎn yèwù fànwéi']]),
      V('产品', 'chǎnpǐn', 'sản phẩm', [['主导产品', 'zhǔdǎo chǎnpǐn'], ['核心产品', 'héxīn chǎnpǐn']]),
      V('服务', 'fúwù', 'dịch vụ, phục vụ', [['提供服务', 'tígōng fúwù'], ['售后服务', 'shòuhòu fúwù']]),
      V('成立', 'chénglì', 'thành lập', [['成立于……', 'chénglì yú…']]),
      V('总部', 'zǒngbù', 'tổng bộ, trụ sở chính', [['总部设在……', 'zǒngbù shè zài…'], ['公司总部', 'gōngsī zǒngbù']]),
    ],
    examples: {
      行业: [
        S('我们公司在服装行业积累了十五年的专业生产经验。', 'Wǒmen gōngsī zài fúzhuāng hángyè jīlěi le shíwǔ nián de zhuānyè shēngchǎn jīngyàn.', 'Công ty chúng tôi đã tích lũy 15 năm kinh nghiệm sản xuất chuyên nghiệp trong ngành may mặc.'),
        S('行业竞争日趋激烈，企业必须不断创新。', 'Hángyè jìngzhēng rìqū jīliè, qǐyè bìxū búduàn chuàngxīn.', 'Cạnh tranh trong ngành ngày càng gay gắt, doanh nghiệp phải không ngừng đổi mới.'),
        S('了解相关行业的发展动态有利于制定精准的营销策略。', 'Liǎojiě xiāngguān hángyè de fāzhǎn dòngtài yǒulìyú zhìdìng jīngzhǔn de yíngxiāo cèlüè.', 'Nắm được xu hướng phát triển của các ngành liên quan giúp xây dựng chiến lược marketing chính xác.'),
      ],
      主营: [
        S('我们公司的主营业务是热带水果的加工与出口。', 'Wǒmen gōngsī de zhǔyíng yèwù shì rèdài shuǐguǒ de jiāgōng yǔ chūkǒu.', 'Mảng kinh doanh chính của công ty chúng tôi là chế biến và xuất khẩu trái cây nhiệt đới.'),
        S('他们是一家主营服装代工出口的跨国贸易企业。', 'Tāmen shì yì jiā zhǔyíng fúzhuāng dàigōng chūkǒu de kuàguó màoyì qǐyè.', 'Họ là một doanh nghiệp thương mại đa quốc gia, kinh doanh chính là gia công may mặc xuất khẩu.'),
        S('请问贵公司的主营产品包含智能厨房设备吗？', 'Qǐngwèn guì gōngsī de zhǔyíng chǎnpǐn bāohán zhìnéng chúfáng shèbèi ma?', 'Xin hỏi sản phẩm chính của quý công ty có bao gồm thiết bị nhà bếp thông minh không?'),
      ],
      业务范围: [
        S('我们公司的业务范围覆盖东南亚及中国华南市场。', 'Wǒmen gōngsī de yèwù fànwéi fùgài Dōngnányà jí Zhōngguó Huánán shìchǎng.', 'Phạm vi kinh doanh của công ty chúng tôi bao phủ Đông Nam Á và thị trường Hoa Nam, Trung Quốc.'),
        S('这家公司业务范围涵盖了多个行业，包括能源、金融等等。', 'Zhè jiā gōngsī yèwù fànwéi hángài le duō ge hángyè, bāokuò néngyuán, jīnróng děngděng.', 'Phạm vi kinh doanh của công ty này bao gồm nhiều ngành như năng lượng, tài chính, v.v.'),
        S('为了拓展海外市场，我们正在找有经验的国际业务合作伙伴。', 'Wèile tuòzhǎn hǎiwài shìchǎng, wǒmen zhèngzài zhǎo yǒu jīngyàn de guójì yèwù hézuò huǒbàn.', 'Để mở rộng thị trường nước ngoài, chúng tôi đang tìm đối tác kinh doanh quốc tế có kinh nghiệm.'),
      ],
      产品: [
        S('高品质的产品赢得了海外客户的一致好评。', 'Gāo pǐnzhì de chǎnpǐn yíngdé le hǎiwài kèhù de yízhì hǎopíng.', 'Sản phẩm chất lượng cao đã nhận được đánh giá tốt từ khách hàng nước ngoài.'),
        S('越南冷冻榴莲是我们面向中国市场的主导产品。', 'Yuènán lěngdòng liúlián shì wǒmen miànxiàng Zhōngguó shìchǎng de zhǔdǎo chǎnpǐn.', 'Sầu riêng đông lạnh Việt Nam là sản phẩm chủ lực của chúng tôi cho thị trường Trung Quốc.'),
        S('这款新研发的智能音箱是公司的核心产品。', 'Zhè kuǎn xīn yánfā de zhìnéng yīnxiāng shì gōngsī de héxīn chǎnpǐn.', 'Mẫu loa thông minh mới phát triển này là sản phẩm cốt lõi của công ty.'),
      ],
      服务: [
        S('我们的服务范围涵盖了各个领域，以满足不同客户的需求。', 'Wǒmen de fúwù fànwéi hángài le gège lǐngyù, yǐ mǎnzú bùtóng kèhù de xūqiú.', 'Phạm vi dịch vụ của chúng tôi bao trùm nhiều lĩnh vực để đáp ứng nhu cầu của các khách hàng khác nhau.'),
        S('我们致力于为全球客户提供服务，包括定制与配送。', 'Wǒmen zhìlìyú wèi quánqiú kèhù tígōng fúwù, bāokuò dìngzhì yǔ pèisòng.', 'Chúng tôi nỗ lực cung cấp dịch vụ cho khách hàng toàn cầu, bao gồm đặt làm riêng và giao hàng.'),
        S('完善的售后服务是我们区别于其他竞争对手的关键。', 'Wánshàn de shòuhòu fúwù shì wǒmen qūbié yú qítā jìngzhēng duìshǒu de guānjiàn.', 'Dịch vụ hậu mãi hoàn thiện là điểm then chốt giúp chúng tôi khác biệt với đối thủ.'),
      ],
      成立: [
        S('我们打算在今年年底成立一个专门的客服部门。', 'Wǒmen dǎsuàn zài jīnnián niándǐ chénglì yí ge zhuānmén de kèfù bùmén.', 'Chúng tôi dự định cuối năm nay thành lập một bộ phận chăm sóc khách hàng riêng.'),
        S('我们正在考虑成立一个独立的部门来管理售后服务。', 'Wǒmen zhèngzài kǎolǜ chénglì yí ge dúlì de bùmén lái guǎnlǐ shòuhòu fúwù.', 'Chúng tôi đang cân nhắc thành lập một bộ phận độc lập để quản lý dịch vụ hậu mãi.'),
        S('华为是一家成立于1987年的中国科技公司，现在业务遍及全世界。', 'Huáwéi shì yì jiā chénglì yú yī jiǔ bā qī nián de Zhōngguó kējì gōngsī, xiànzài yèwù biànjí quán shìjiè.', 'Huawei là công ty công nghệ Trung Quốc thành lập năm 1987, nay hoạt động khắp thế giới.'),
      ],
      总部: [
        S('我需要去总部开会，大概三天后才能回来。', 'Wǒ xūyào qù zǒngbù kāihuì, dàgài sān tiān hòu cái néng huílai.', 'Tôi phải lên trụ sở chính họp, khoảng ba ngày sau mới về được.'),
        S('这家银行在全球有上千家分行，总部在伦敦。', 'Zhè jiā yínháng zài quánqiú yǒu shàng qiān jiā fēnháng, zǒngbù zài Lúndūn.', 'Ngân hàng này có hơn nghìn chi nhánh trên toàn cầu, trụ sở chính ở London.'),
        S('这家跨国公司的总部设在美国，但在中国有很多工厂。', 'Zhè jiā kuàguó gōngsī de zǒngbù shè zài Měiguó, dàn zài Zhōngguó yǒu hěn duō gōngchǎng.', 'Trụ sở chính của công ty đa quốc gia này đặt ở Mỹ, nhưng có nhiều nhà máy ở Trung Quốc.'),
      ],
    },
    structures: [
      {
        pattern: '主要 + 生产 / 做 / 销往……', pinyin: 'zhǔyào + shēngchǎn / zuò / xiāowǎng…', meaning: 'chủ yếu sản xuất / làm / tiêu thụ sang… (giới thiệu hoạt động kinh doanh chính)',
        notes: ['**主要生产 / 做……**: giới thiệu sản phẩm hoặc dịch vụ kinh doanh chính.', '**主要销往……**: giới thiệu thị trường tiêu thụ chính.'], hl: ['主要'],
        examples: [
          S('我们公司主要生产、出口智能家用电器。', 'Wǒmen gōngsī zhǔyào shēngchǎn, chūkǒu zhìnéng jiāyòng diànqì.', 'Công ty chúng tôi chủ yếu sản xuất và xuất khẩu thiết bị điện gia dụng thông minh.'),
          S('我们主要做热带水果冻干与浓缩果汁加工。', 'Wǒmen zhǔyào zuò rèdài shuǐguǒ dònggān yǔ nóngsuō guǒzhī jiāgōng.', 'Chúng tôi chủ yếu làm sấy lạnh trái cây nhiệt đới và chế biến nước ép cô đặc.'),
          S('我们的产品主要销往中国华南和华东地区。', 'Wǒmen de chǎnpǐn zhǔyào xiāowǎng Zhōngguó Huánán hé Huádōng dìqū.', 'Sản phẩm của chúng tôi chủ yếu tiêu thụ ở khu vực Hoa Nam và Hoa Đông, Trung Quốc.'),
        ],
      },
      {
        pattern: '是一家……的公司', pinyin: 'shì yì jiā … de gōngsī', meaning: 'là một công ty… (khái quát tình hình công ty)',
        notes: ['Giữa 一家 và 的公司 là **định ngữ**: thời gian thành lập, trụ sở chính, lĩnh vực kinh doanh chính.', 'Thành phần trung tâm có thể là 公司 / 企业 / 工厂.'], hl: ['是一家'],
        examples: [
          S('我们是一家总部在韩国、专注于软件开发的外资企业。', 'Wǒmen shì yì jiā zǒngbù zài Hánguó, zhuānzhù yú ruǎnjiàn kāifā de wàizī qǐyè.', 'Chúng tôi là một doanh nghiệp vốn nước ngoài có trụ sở ở Hàn Quốc, chuyên về phát triển phần mềm.'),
          S('我们是一家成立十五年、主营纺织品出口的公司。', 'Wǒmen shì yì jiā chénglì shíwǔ nián, zhǔyíng fǎngzhīpǐn chūkǒu de gōngsī.', 'Chúng tôi là một công ty đã thành lập 15 năm, kinh doanh chính là xuất khẩu hàng dệt may.'),
          S('我们是一家跨国经营、业务覆盖东南亚的综合贸易公司。', 'Wǒmen shì yì jiā kuàguó jīngyíng, yèwù fùgài Dōngnányà de zōnghé màoyì gōngsī.', 'Chúng tôi là một công ty thương mại tổng hợp kinh doanh đa quốc gia, hoạt động phủ khắp Đông Nam Á.'),
        ],
      },
    ],
    groups: {
      'Đối chiếu: hai cách giới thiệu công ty': [
        S('我们公司很大，做很多东西，你们可以看看。', 'Wǒmen gōngsī hěn dà, zuò hěn duō dōngxi, nǐmen kěyǐ kànkan.', 'Cách A (mơ hồ): Công ty chúng tôi rất lớn, làm nhiều thứ lắm, các anh xem thử đi.'),
        S('我们是一家成立于2015年、主营纺织品代工的公司，总部在胡志明市。', 'Wǒmen shì yì jiā chénglì yú èr líng yī wǔ nián, zhǔyíng fǎngzhīpǐn dàigōng de gōngsī, zǒngbù zài Húzhìmíng Shì.', 'Cách B (chuyên nghiệp): Chúng tôi là công ty thành lập năm 2015, kinh doanh chính là gia công hàng dệt may, trụ sở ở TP. Hồ Chí Minh.'),
      ],
      'Nghe & đáp': [
        S('黎经理的公司总部在哪里？', 'Lí jīnglǐ de gōngsī zǒngbù zài nǎlǐ?', 'Trụ sở chính công ty của giám đốc Lê ở đâu?'),
        S('总部在越南河内。', 'Zǒngbù zài Yuènán Hénèi.', 'Trụ sở chính ở Hà Nội, Việt Nam.'),
        S('他们在什么地方设有分公司？', 'Tāmen zài shénme dìfang shè yǒu fēngōngsī?', 'Họ có chi nhánh ở đâu?'),
        S('在中国广州设有分公司。', 'Zài Zhōngguó Guǎngzhōu shè yǒu fēngōngsī.', 'Có chi nhánh ở Quảng Châu, Trung Quốc.'),
        S('这家公司成立多久了？主营什么业务？', 'Zhè jiā gōngsī chénglì duō jiǔ le? Zhǔyíng shénme yèwù?', 'Công ty này thành lập bao lâu rồi? Kinh doanh chính mảng gì?'),
        S('成立已有八年，主营家用电器研发与出口。', 'Chénglì yǐ yǒu bā nián, zhǔyíng jiāyòng diànqì yánfā yǔ chūkǒu.', 'Đã thành lập 8 năm, kinh doanh chính là nghiên cứu phát triển và xuất khẩu đồ điện gia dụng.'),
      ],
      'Thẻ biến số': [
        S('你们工厂有多大？能接五十万件的订单吗？', 'Nǐmen gōngchǎng yǒu duō dà? Néng jiē wǔshí wàn jiàn de dìngdān ma?', 'Nhà máy các anh rộng bao nhiêu? Có nhận được đơn 500 nghìn chiếc không?'),
      ],
    },
    dialogues: [{
      title: 'Hội thoại: 史密斯 và 黎经理', lines: [
        ['A · 史密斯', '黎经理，您好！看了你们展位的样品，我想了解一下，贵公司主要做什么业务？', 'Lí jīnglǐ, nín hǎo! Kàn le nǐmen zhǎnwèi de yàngpǐn, wǒ xiǎng liǎojiě yíxià, guì gōngsī zhǔyào zuò shénme yèwù?', 'Chào giám đốc Lê! Xem hàng mẫu ở gian hàng của các anh, tôi muốn tìm hiểu quý công ty chủ yếu kinh doanh mảng gì?'],
        ['B · 黎经理', '史密斯先生，您好！我们是一家主营家用电器研发与出口的跨国公司。总部在越南河内，在中国广州设有分公司。', 'Shǐmìsī xiānsheng, nín hǎo! Wǒmen shì yì jiā zhǔyíng jiāyòng diànqì yánfā yǔ chūkǒu de kuàguó gōngsī. Zǒngbù zài Yuènán Hénèi, zài Zhōngguó Guǎngzhōu shè yǒu fēngōngsī.', 'Chào ông Smith! Chúng tôi là công ty đa quốc gia, kinh doanh chính là nghiên cứu phát triển và xuất khẩu đồ điện gia dụng. Trụ sở chính ở Hà Nội, có chi nhánh ở Quảng Châu, Trung Quốc.'],
        ['A · 史密斯', '公司规模真大啊！请问你们成立多久了？主要市场在哪里？', 'Gōngsī guīmó zhēn dà a! Qǐngwèn nǐmen chénglì duō jiǔ le? Zhǔyào shìchǎng zài nǎlǐ?', 'Quy mô công ty lớn thật! Xin hỏi các anh thành lập bao lâu rồi? Thị trường chính ở đâu?'],
        ['B · 黎经理', '我们公司成立已有八年，业务范围主要覆盖东南亚和中国市场。', 'Wǒmen gōngsī chénglì yǐ yǒu bā nián, yèwù fànwéi zhǔyào fùgài Dōngnányà hé Zhōngguó shìchǎng.', 'Công ty chúng tôi đã thành lập 8 năm, phạm vi kinh doanh chủ yếu bao phủ Đông Nam Á và thị trường Trung Quốc.'],
      ],
    }],
    notes: [
      '**Cách giới thiệu tốt** (slide Đối chiếu): có **thời gian thành lập + lĩnh vực kinh doanh chính + trụ sở chính**, ngắn gọn, chuyên nghiệp, đáng tin. Tránh kiểu mơ hồ "công ty rất lớn, làm nhiều thứ".',
      '**Chốt P1 – 01**: nói **ngành nghề và lĩnh vực kinh doanh chính** trước, để khách biết ngay bạn làm gì.',
      '**Chốt P1 – 02**: dùng **thời gian thành lập, trụ sở chính và quy mô** để tăng độ tin cậy.',
      '**Chốt P1 – 03**: thông tin phải chính xác, **con số phải rõ ràng**.',
      '*(Bài này chưa có bản tóm tắt buổi học. Nội dung lấy từ slide, bản dịch do Claude dịch.)*',
    ],
  }),

  build({ ...B2, id: 'b2-2', session: 2, date: '', topic: 'giới thiệu thị trường, nhóm khách hàng, quy mô và lợi thế cạnh tranh' }, {
    vocab: [
      V('市场', 'shìchǎng', 'thị trường', [['主要市场', 'zhǔyào shìchǎng'], ['目标市场', 'mùbiāo shìchǎng']]),
      V('客户群', 'kèhùqún', 'nhóm khách hàng', [['目标客户群', 'mùbiāo kèhùqún']]),
      V('优势', 'yōushì', 'ưu thế, lợi thế', [['核心优势', 'héxīn yōushì'], ['竞争优势', 'jìngzhēng yōushì']]),
      V('规模', 'guīmó', 'quy mô', [['生产规模', 'shēngchǎn guīmó'], ['公司规模', 'gōngsī guīmó']]),
      V('覆盖', 'fùgài', 'bao phủ, phủ sóng', [['覆盖市场', 'fùgài shìchǎng'], ['业务覆盖', 'yèwù fùgài']]),
      V('分公司', 'fēngōngsī', 'chi nhánh công ty', [['设立分公司', 'shèlì fēngōngsī']]),
      V('知名度', 'zhīmíngdù', 'mức độ nổi tiếng', [['提高知名度', 'tígāo zhīmíngdù'], ['扩大知名度', 'kuòdà zhīmíngdù']]),
    ],
    examples: {
      市场: [
        S('中国华东地区是我们公司目前最主要的出口市场。', 'Zhōngguó Huádōng dìqū shì wǒmen gōngsī mùqián zuì zhǔyào de chūkǒu shìchǎng.', 'Khu vực Hoa Đông, Trung Quốc hiện là thị trường xuất khẩu chính nhất của công ty chúng tôi.'),
        S('明确目标市场后，销售团队制定了详细的推广计划。', 'Míngquè mùbiāo shìchǎng hòu, xiāoshòu tuánduì zhìdìng le xiángxì de tuīguǎng jìhuà.', 'Sau khi xác định rõ thị trường mục tiêu, đội bán hàng đã lập kế hoạch quảng bá chi tiết.'),
        S('这款产品在东南亚市场拥有非常高的市场占有率。', 'Zhè kuǎn chǎnpǐn zài Dōngnányà shìchǎng yōngyǒu fēicháng gāo de shìchǎng zhànyǒulǜ.', 'Sản phẩm này có thị phần rất cao ở thị trường Đông Nam Á.'),
      ],
      客户群: [
        S('我们的客户群主要是年轻人，所以产品设计偏向时尚。', 'Wǒmen de kèhùqún zhǔyào shì niánqīngrén, suǒyǐ chǎnpǐn shèjì piānxiàng shíshàng.', 'Nhóm khách hàng của chúng tôi chủ yếu là người trẻ, nên thiết kế sản phẩm thiên về thời trang.'),
        S('销售部门建议我们把客户群分成几类，方便提供不同的服务。', 'Xiāoshòu bùmén jiànyì wǒmen bǎ kèhùqún fēnchéng jǐ lèi, fāngbiàn tígōng bùtóng de fúwù.', 'Bộ phận bán hàng đề nghị chia nhóm khách hàng thành vài loại để tiện cung cấp dịch vụ khác nhau.'),
        S('不同地区的客户群有不同的消费习惯，我们要分别制定计划。', 'Bùtóng dìqū de kèhùqún yǒu bùtóng de xiāofèi xíguàn, wǒmen yào fēnbié zhìdìng jìhuà.', 'Nhóm khách hàng ở các vùng khác nhau có thói quen tiêu dùng khác nhau, chúng ta phải lập kế hoạch riêng.'),
      ],
      优势: [
        S('相比同类工厂，质量稳定是我们的核心优势。', 'Xiāngbǐ tónglèi gōngchǎng, zhìliàng wěndìng shì wǒmen de héxīn yōushì.', 'So với các nhà máy cùng loại, chất lượng ổn định là lợi thế cốt lõi của chúng tôi.'),
        S('价格合理与交期准时构成了我们强有力的竞争优势。', 'Jiàgé hélǐ yǔ jiāoqī zhǔnshí gòuchéng le wǒmen qiángyǒulì de jìngzhēng yōushì.', 'Giá hợp lý và giao hàng đúng hạn tạo nên lợi thế cạnh tranh mạnh mẽ của chúng tôi.'),
        S('发挥本地原产地的优势，能有效降低原料采购成本。', 'Fāhuī běndì yuánchǎndì de yōushì, néng yǒuxiào jiàngdī yuánliào cǎigòu chéngběn.', 'Phát huy lợi thế vùng nguyên liệu tại chỗ giúp giảm hiệu quả chi phí thu mua nguyên liệu.'),
      ],
      规模: [
        S('随着订单量增加，工厂的生产规模比去年扩大了一倍。', 'Suízhe dìngdānliàng zēngjiā, gōngchǎng de shēngchǎn guīmó bǐ qùnián kuòdà le yí bèi.', 'Cùng với lượng đơn hàng tăng, quy mô sản xuất của nhà máy đã tăng gấp đôi so với năm ngoái.'),
        S('我们公司虽然规模不大，但生产效率非常高。', 'Wǒmen gōngsī suīrán guīmó bú dà, dàn shēngchǎn xiàolǜ fēicháng gāo.', 'Công ty chúng tôi tuy quy mô không lớn nhưng hiệu suất sản xuất rất cao.'),
        S('大规模的自动化生产有利于进一步降低单位成本。', 'Dà guīmó de zìdònghuà shēngchǎn yǒulìyú jìnyíbù jiàngdī dānwèi chéngběn.', 'Sản xuất tự động hóa quy mô lớn giúp giảm thêm chi phí trên mỗi đơn vị.'),
      ],
      覆盖: [
        S('我们的销售网络已经成功覆盖市场，包括中越主要城市。', 'Wǒmen de xiāoshòu wǎngluò yǐjīng chénggōng fùgài shìchǎng, bāokuò Zhōng Yuè zhǔyào chéngshì.', 'Mạng lưới bán hàng của chúng tôi đã phủ được thị trường, gồm các thành phố lớn của Trung Quốc và Việt Nam.'),
        S('公司的业务覆盖了原料采购、加工生产和出口销售全流程。', 'Gōngsī de yèwù fùgài le yuánliào cǎigòu, jiāgōng shēngchǎn hé chūkǒu xiāoshòu quán liúchéng.', 'Hoạt động của công ty bao trùm toàn bộ quy trình: thu mua nguyên liệu, chế biến sản xuất và bán hàng xuất khẩu.'),
        S('这款产品的推广范围将覆盖东盟所有成员国。', 'Zhè kuǎn chǎnpǐn de tuīguǎng fànwéi jiāng fùgài Dōngméng suǒyǒu chéngyuánguó.', 'Phạm vi quảng bá sản phẩm này sẽ phủ tất cả các nước thành viên ASEAN.'),
      ],
      分公司: [
        S('为了更好地服务中国买家，我们在广州设立分公司。', 'Wèile gèng hǎo de fúwù Zhōngguó mǎijiā, wǒmen zài Guǎngzhōu shèlì fēngōngsī.', 'Để phục vụ người mua Trung Quốc tốt hơn, chúng tôi lập chi nhánh ở Quảng Châu.'),
        S('您可以直接联系我们河内分公司的销售代表。', 'Nín kěyǐ zhíjiē liánxì wǒmen Hénèi fēngōngsī de xiāoshòu dàibiǎo.', 'Anh có thể liên hệ trực tiếp đại diện bán hàng của chi nhánh Hà Nội.'),
        S('分公司主要负责越南市场的市场调研与售后对接。', 'Fēngōngsī zhǔyào fùzé Yuènán shìchǎng de shìchǎng diàoyán yǔ shòuhòu duìjiē.', 'Chi nhánh chủ yếu phụ trách nghiên cứu thị trường Việt Nam và kết nối hậu mãi.'),
      ],
      知名度: [
        S('参加国际展会是提高知名度的有效途径之一。', 'Cānjiā guójì zhǎnhuì shì tígāo zhīmíngdù de yǒuxiào tújìng zhī yī.', 'Tham gia hội chợ quốc tế là một trong những cách hiệu quả để nâng cao độ nhận diện.'),
        S('我们希望通过品牌宣传，进一步扩大知名度。', 'Wǒmen xīwàng tōngguò pǐnpái xuānchuán, jìnyíbù kuòdà zhīmíngdù.', 'Chúng tôi mong qua quảng bá thương hiệu sẽ mở rộng thêm độ nhận diện.'),
        S('这个品牌在电源行业奠定了良好的声誉和相当高的知名度。', 'Zhège pǐnpái zài diànyuán hángyè diàndìng le liánghǎo de shēngyù hé xiāngdāng gāo de zhīmíngdù.', 'Thương hiệu này đã tạo dựng uy tín tốt và độ nổi tiếng khá cao trong ngành nguồn điện.'),
      ],
    },
    structures: [{
      pattern: '相比A，我们的优势是……', pinyin: 'xiāngbǐ A, wǒmen de yōushì shì…', meaning: 'So với A, lợi thế của chúng tôi là… (làm nổi bật lợi thế cạnh tranh)',
      notes: ['**So sánh với**: doanh nghiệp cùng loại (同类企业) / nhà máy khác (其他工厂) / đối thủ khác (其他对手).', '**Lợi thế**: chất lượng, giá cả, thời gian giao hàng. Không hạ thấp đối thủ.'], hl: ['相比', '优势是'],
      examples: [
        S('相比同类企业，我们的优势是价格更具竞争力。', 'Xiāngbǐ tónglèi qǐyè, wǒmen de yōushì shì jiàgé gèng jù jìngzhēnglì.', 'So với các doanh nghiệp cùng loại, lợi thế của chúng tôi là giá cạnh tranh hơn.'),
        S('相比其他工厂，我们的核心优势是产品质量非常稳定。', 'Xiāngbǐ qítā gōngchǎng, wǒmen de héxīn yōushì shì chǎnpǐn zhìliàng fēicháng wěndìng.', 'So với các nhà máy khác, lợi thế cốt lõi của chúng tôi là chất lượng sản phẩm rất ổn định.'),
        S('相比其他对手，我们的优势是交期更短、发货速度更快。', 'Xiāngbǐ qítā duìshǒu, wǒmen de yōushì shì jiāoqī gèng duǎn, fāhuò sùdù gèng kuài.', 'So với các đối thủ khác, lợi thế của chúng tôi là thời gian giao hàng ngắn hơn, gửi hàng nhanh hơn.'),
      ],
    }],
    groups: {
      'Nghe & đáp': [
        S('这家公司的客户群主要是？', 'Zhè jiā gōngsī de kèhùqún zhǔyào shì?', 'Nhóm khách hàng chính của công ty này là ai?'),
        S('大型超市和批发商。', 'Dàxíng chāoshì hé pīfāshāng.', 'Siêu thị lớn và nhà bán buôn.'),
        S('相比同类企业，这家公司有什么核心优势？', 'Xiāngbǐ tónglèi qǐyè, zhè jiā gōngsī yǒu shénme héxīn yōushì?', 'So với doanh nghiệp cùng loại, công ty này có lợi thế cốt lõi gì?'),
        S('产品质量非常稳定，技术领先，价格很有竞争力。', 'Chǎnpǐn zhìliàng fēicháng wěndìng, jìshù lǐngxiān, jiàgé hěn yǒu jìngzhēnglì.', 'Chất lượng sản phẩm rất ổn định, công nghệ dẫn đầu, giá rất cạnh tranh.'),
        S('希望有机会合作，并想安排一次工厂参观。', 'Xīwàng yǒu jīhuì hézuò, bìng xiǎng ānpái yí cì gōngchǎng cānguān.', 'Mong có cơ hội hợp tác và muốn sắp xếp một buổi tham quan nhà máy.'),
      ],
      'Thẻ biến số': [
        S('我听说越南的塑料产品质量不如广东的，你们拿什么保证？', 'Wǒ tīngshuō Yuènán de sùliào chǎnpǐn zhìliàng bùrú Guǎngdōng de, nǐmen ná shénme bǎozhèng?', 'Tôi nghe nói chất lượng đồ nhựa Việt Nam không bằng Quảng Đông, các anh lấy gì đảm bảo?'),
      ],
    },
    dialogues: [{
      title: 'Hội thoại: 史密斯 và 黎经理 (lợi thế cạnh tranh)', lines: [
        ['A · 史密斯', '黎经理，请问你们的客户群主要是？', 'Lí jīnglǐ, qǐngwèn nǐmen de kèhùqún zhǔyào shì?', 'Giám đốc Lê, xin hỏi nhóm khách hàng chính của các anh là ai?'],
        ['B · 黎经理', '我们的客户群主要是大型超市和批发商这类客户。目前已合作超过100家。', 'Wǒmen de kèhùqún zhǔyào shì dàxíng chāoshì hé pīfāshāng zhè lèi kèhù. Mùqián yǐ hézuò chāoguò yìbǎi jiā.', 'Khách hàng chính của chúng tôi là siêu thị lớn và nhà bán buôn. Hiện đã hợp tác với hơn 100 đơn vị.'],
        ['A · 史密斯', '相比同类企业，贵公司有什么竞争优势呢？', 'Xiāngbǐ tónglèi qǐyè, guì gōngsī yǒu shénme jìngzhēng yōushì ne?', 'So với doanh nghiệp cùng loại, quý công ty có lợi thế cạnh tranh gì?'],
        ['B · 黎经理', '我们的核心优势是：产品质量非常稳定，技术领先，而且价格具有很强的竞争力。', 'Wǒmen de héxīn yōushì shì: chǎnpǐn zhìliàng fēicháng wěndìng, jìshù lǐngxiān, érqiě jiàgé jùyǒu hěn qiáng de jìngzhēnglì.', 'Lợi thế cốt lõi của chúng tôi là: chất lượng rất ổn định, công nghệ dẫn đầu, và giá rất cạnh tranh.'],
        ['A · 史密斯', '希望我们能有机会合作。方便的话，能否安排一次工厂参观？', 'Xīwàng wǒmen néng yǒu jīhuì hézuò. Fāngbiàn dehuà, néngfǒu ānpái yí cì gōngchǎng cānguān?', 'Mong chúng ta có cơ hội hợp tác. Nếu tiện, có thể sắp xếp một buổi tham quan nhà máy không?'],
        ['B · 黎经理', '当然！随时欢迎您来考察。', 'Dāngrán! Suíshí huānyíng nín lái kǎochá.', 'Tất nhiên! Lúc nào cũng hoan nghênh ông đến khảo sát.'],
      ],
    }],
    notes: [
      '**Chốt P2 – 01**: lợi thế phải **cụ thể**: chất lượng, giá cả, thời gian giao hàng, tốt nhất là **có số liệu**.',
      '**Chốt P2 – 02**: dùng **相比……** để so sánh với doanh nghiệp cùng loại, **không hạ thấp đối thủ**.',
      '**Chốt P2 – 03**: dùng **chứng nhận, số lượng khách hàng và việc tham quan nhà máy** để xây dựng niềm tin.',
      '**Tổng kết Bài 2**: tổng quan công ty (是一家……的公司) → ngành nghề (主要生产……) → thị trường và khách hàng (覆盖…… / 客户群主要是……) → lợi thế (相比……，我们的优势是……).',
      '*(Bài này chưa có bản tóm tắt buổi học. Nội dung lấy từ slide, bản dịch do Claude dịch.)*',
    ],
  }),
]

// b2-2 đã thay bằng bản tóm tắt buổi 16/11 (md2json.mjs), không ghi đè.
const fromSummary = new Set(['b2-2'])
for (const s of sessions) {
  if (fromSummary.has(s.id)) { console.log('bỏ qua (đã có bản tóm tắt):', s.id); continue }
  fs.writeFileSync(path.join(outDir, `${s.id}.json`), JSON.stringify(s, null, 2) + '\n')
  console.log(s.id, 'từ', s.vocab.length, 'câu', s.sentences.length, 'hội thoại', s.dialogues[0]?.lines.length)
}
