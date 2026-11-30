import React, { useState, useEffect } from 'react';
import {
  NativeModules, View, Text, TouchableOpacity, FlatList, StyleSheet, 
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ReactNativeBlobUtil from 'react-native-blob-util';
import { Share2, Trash2, Download, FileText, FileSpreadsheet, Presentation, File, Eye } from 'lucide-react-native';

import FilePickerModule from '../../native/FilePicker';
import { saveToolHistory, getToolHistory, deleteToolHistory } from '../../services/ToolHistoryManager';
import { COLORS } from '../../theme/colors';
import { showSuccess, showError, showInfo, showConfirm } from '../../components/feedback';
import { ToolHeader } from '../../components/common/ToolHeader';

const { FileShareModule, FileSaverModule, TextToPdfModule } = NativeModules;

// تنظیمات پویا بر اساس نوع ابزار
const TOOL_CONFIG = {
  TEXT: {
    id: 'TEXT_TO_PDF',
    title: 'تبدیل متن به PDF',
    desc: 'فایل متنی (.txt) خود را انتخاب کنید تا به صورت آفلاین به PDF تبدیل شود.',
    mimeType: 'text/plain',
    Icon: FileText,
    iconColor: '#34495E'
  },
  WORD: {
    id: 'WORD_TO_PDF',
    title: 'تبدیل ورد به PDF',
    desc: 'فایل Word خود را انتخاب کنید تا از طریق سرور به PDF تبدیل شود.',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    Icon: File,
    iconColor: '#2980b9'
  },
  EXCEL: {
    id: 'EXCEL_TO_PDF',
    title: 'تبدیل اکسل به PDF',
    desc: 'فایل Excel خود را انتخاب کنید تا از طریق سرور به PDF تبدیل شود.',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    Icon: FileSpreadsheet,
    iconColor: '#27ae60'
  },
  POWERPOINT: {
    id: 'PPT_TO_PDF',
    title: 'تبدیل پاورپوینت به PDF',
    desc: 'فایل PowerPoint خود را انتخاب کنید تا از طریق سرور به PDF تبدیل شود.',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    Icon: Presentation,
    iconColor: '#d35400'
  }
};

const DocumentToPdfScreen = ({ route, navigation }) => {
  // دریافت نوع ابزار از ناوبری (مثلا 'TEXT' یا 'WORD')
  const docType = route.params?.type || 'TEXT';
  const config = TOOL_CONFIG[docType];

  const [history, setHistory] = useState([]);
  const [savedItems, setSavedItems] = useState({});
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => { loadHistory(); }, [docType]);
  const loadHistory = async () => { setHistory(await getToolHistory(config.id)); };

  const handlePickAndConvert = async () => {
    try {
      // استفاده از پیکر جدید با فیلتر پسوند
      const urisArray = await FilePickerModule.pickDocument(config.mimeType);
      const uri = Array.isArray(urisArray) ? urisArray[0] : urisArray;
      if (!uri) return;

      setIsLoading(true);

      let resultPath = '';

      if (docType === 'TEXT') {
        // پردازش کاملا بومی و آفلاین برای متن
        resultPath = await TextToPdfModule.convertTextToPdf(uri);
      } else {
        // شبیه‌سازی ارسال به بک‌اند Node.js برای فایل‌های آفیس
        // در اینجا باید متد fetch یا axios خود را برای ارسال فایل به API قرار دهید
        await new Promise(resolve => setTimeout(resolve, 2500)); 
        showInfo("در این بخش فایل باید به API بک‌اند شما ارسال شود تا فرمت و جداول حفظ شوند.");
        setIsLoading(false);
        return;
      }
      
      const stat = await ReactNativeBlobUtil.fs.stat(resultPath);
      const sizeStr = (stat.size / 1024).toFixed(1) + " KB";
      const fileName = `Document_${Date.now()}.pdf`;
      
      await saveToolHistory(config.id, fileName, resultPath, sizeStr, 'PDF');
      loadHistory();
      showSuccess("فایل شما با موفقیت به PDF تبدیل شد.");
    } catch (err) {
      if (err !== 'CANCELLED' && err?.code !== 'CANCELLED') {
        showError(err.message || "خطا در پردازش فایل");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = (id) => {
    showConfirm({
      title: 'حذف از تاریخچه',
      message: 'آیا از حذف این سند از تاریخچه اطمینان دارید؟',
      type: 'danger',
      confirmText: 'حذف',
      cancelText: 'انصراف',
      onConfirm: async () => {
        setHistory(await deleteToolHistory(config.id, id));
        showSuccess('سند با موفقیت حذف شد.');
      },
    });
  };

  const handleShare = async (path) => {
    try { await FileShareModule.shareFile(path, 'application/pdf'); } catch (err) {}
  };

  const handleSaveToDevice = async (item) => {
    try {
      await FileSaverModule.saveFile(item.resultPath, false);
      setSavedItems(prev => ({ ...prev, [item.id]: true }));
      setTimeout(() => setSavedItems(prev => ({ ...prev, [item.id]: false })), 3000);
      showSuccess('فایل با موفقیت ذخیره شد.');
    } catch (err) { 
      showError("ذخیره فایل با مشکل مواجه شد."); 
    }
  };

  const IconComponent = config.Icon;

  return (
    <SafeAreaView style={styles.container}>
      <ToolHeader title={config.title} />
      <View style={styles.content}>
        <View style={styles.actionBox}>
        <View style={styles.actionHeader}>
          <IconComponent color={config.iconColor} size={35} />
          <Text style={styles.actionTitle}>{config.title}</Text>
        </View>
        <Text style={styles.actionDesc}>{config.desc}</Text>
        
        <TouchableOpacity 
          style={[styles.convertButton, { backgroundColor: config.iconColor }]} 
          onPress={handlePickAndConvert} 
          disabled={isLoading}
        >
          {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.convertButtonText}>انتخاب فایل و تبدیل</Text>}
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>تاریخچه خروجی‌ها</Text>
      <FlatList
        data={history}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 20 }}
        renderItem={({ item }) => (
          <View style={styles.historyCard}>
            <TouchableOpacity style={styles.absoluteDeleteBtn} onPress={() => handleDelete(item.id)}>
              <Trash2 color="#e74c3c" size={18} />
            </TouchableOpacity>
            
            <View style={styles.historyContent}>
              <View style={[styles.iconWrapper, { backgroundColor: config.iconColor + '15' }]}>
                <FileText color={config.iconColor} size={30} />
              </View>
              <View style={[styles.infoBox, { paddingRight: 40 }]}>
                <Text style={styles.historyTitle} numberOfLines={1}>{item.title}</Text>
                <View style={styles.metaDataRow}>
                  <Text style={styles.metaText}>{item.size}</Text>
                  <Text style={styles.metaDivider}>|</Text>
                  <Text style={styles.metaText}>{item.format}</Text> 
                </View>
              </View>
            </View>
            
            <View style={styles.actionButtonsRow}>
              <TouchableOpacity style={[styles.actionBtn, styles.saveBtn]} onPress={() => handleSaveToDevice(item)}>
                <Download color="#27ae60" size={16} />
                <View style={styles.actionTextCol}>
                  <Text style={[styles.actionText, {color: '#27ae60'}]}>ذخیره فایل</Text>
                  {savedItems[item.id] && <Text style={styles.savedSuccessText}>✓ ذخیره شد</Text>}
                </View>
              </TouchableOpacity>
              
              <TouchableOpacity style={[styles.actionBtn, styles.shareBtn]} onPress={() => handleShare(item.resultPath)}>
                <Share2 color="#3498db" size={16} /><Text style={[styles.actionText, {color: '#3498db'}]}>اشتراک</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.actionBtn, styles.viewBtn]} onPress={() => navigation.navigate('PdfViewerScreen', { path: `file://${item.resultPath}` })}>
                <Eye color="#2ecc71" size={16} /><Text style={[styles.actionText, {color: '#2ecc71'}]}>مشاهده</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { flex: 1, padding: 16 },
  actionBox: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 20,
    elevation: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 25,
  },
  actionHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', marginBottom: 10, gap: 10 },
  actionTitle: { fontSize: 20, fontWeight: 'bold', color: '#2c3e50' },
  actionDesc: { fontSize: 13, color: '#7f8c8d', textAlign: 'center', marginBottom: 20, lineHeight: 22 },
  convertButton: { padding: 15, borderRadius: 10, alignItems: 'center' },
  convertButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  
  sectionTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15, textAlign: 'right', color: '#333' },
  historyCard: { backgroundColor: '#fff', borderRadius: 12, marginBottom: 15, elevation: 2, overflow: 'hidden', position: 'relative' },
  absoluteDeleteBtn: { position: 'absolute', top: 10, right: 10, zIndex: 10, padding: 6, backgroundColor: 'rgba(253, 237, 236, 0.9)', borderRadius: 8 },
  historyContent: { flexDirection: 'row-reverse', padding: 15, borderBottomWidth: 1, borderBottomColor: '#f1f2f6', alignItems: 'center' },
  iconWrapper: { width: 60, height: 60, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginLeft: 15 },
  infoBox: { flex: 1, alignItems: 'flex-end', justifyContent: 'center' },
  historyTitle: { fontWeight: 'bold', fontSize: 14, color: '#2c3e50', marginBottom: 6, textAlign: 'left', direction: 'ltr' },
  metaDataRow: { flexDirection: 'row-reverse', alignItems: 'center' },
  metaText: { fontSize: 11, color: '#7f8c8d', fontWeight: 'bold' },
  metaDivider: { marginHorizontal: 6, color: '#bdc3c7', fontSize: 10 },
  
  actionButtonsRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', padding: 10, gap: 8, backgroundColor: '#fafbfc' },
  actionBtn: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 8, gap: 5 },
  saveBtn: { flex: 1.2, backgroundColor: '#e9f7ef' },
  shareBtn: { flex: 1, backgroundColor: '#ebf5fb' },
  viewBtn: { flex: 1, backgroundColor: '#fdfefe', borderWidth: 1, borderColor: '#e1e8ed' },
  actionTextCol: { alignItems: 'center' },
  actionText: { fontSize: 12, fontWeight: 'bold' },
  savedSuccessText: { color: '#27ae60', fontSize: 10, fontWeight: 'bold', marginTop: 2 },
});

export default DocumentToPdfScreen;