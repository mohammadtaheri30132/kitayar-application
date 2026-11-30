import React, { useState, useEffect } from 'react';
import {
  NativeModules, View, Text, TouchableOpacity, FlatList, StyleSheet, 
  ActivityIndicator, TextInput, KeyboardAvoidingView, Platform, Modal
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ReactNativeBlobUtil from 'react-native-blob-util';
import { 
  Share2, Trash2, Download, Eye, FileText, 
  Layers, FileMinus, Droplet, RotateCw, Lock, Scissors,
  Minimize2, FileOutput, ArrowUpDown
} from 'lucide-react-native';

import FilePickerModule from '../../native/FilePicker';
import { saveToolHistory, getToolHistory, deleteToolHistory } from '../../services/ToolHistoryManager';
import { COLORS } from '../../theme/colors';
import { showSuccess, showError, showWarning, showConfirm } from '../../components/feedback';
import { ToolHeader } from '../../components/common/ToolHeader';

const { FileShareModule, FileSaverModule, AdvancedPdfModule } = NativeModules;

const ADVANCED_TOOLS_CONFIG = {
  'MERGE_PDF': { title: 'ترکیب فایل‌های PDF', desc: 'چند فایل PDF انتخاب کنید تا با هم ادغام شوند.', Icon: Layers, color: '#3498db', requiresParam: false },
  'SPLIT_PDF': { title: 'استخراج صفحه', desc: 'شماره صفحه‌ای که می‌خواهید جدا شود را وارد کنید.', Icon: Scissors, color: '#e74c3c', requiresParam: true, paramPlaceholder: 'مثال: 1' },
  'DELETE_PAGES': { title: 'حذف و ویرایش صفحات', desc: 'فایل را انتخاب کنید تا وارد محیط ویرایش و جابه‌جایی شوید.', Icon: FileMinus, color: '#e67e22', requiresParam: false },
  'ROTATE_PAGES': { title: 'چرخش صفحات PDF', desc: 'فایل را انتخاب کنید تا وارد محیط چرخش بصری شوید.', Icon: RotateCw, color: '#f1c40f', requiresParam: false },
  'WATERMARK_PDF': { title: 'افزودن واترمارک', desc: 'متن واترمارک خود را بنویسید (فقط انگلیسی).', Icon: Droplet, color: '#34495e', requiresParam: true, paramPlaceholder: 'مثال: KITAYAR' },
  'ENCRYPT_PDF': { title: 'رمزگذاری PDF', desc: 'رمز عبوری که می‌خواهید روی فایل بگذارید را بنویسید.', Icon: Lock, color: '#c0392b', requiresParam: true, paramPlaceholder: 'رمز عبور' },
  'COMPRESS_PDF': { title: 'فشرده‌سازی PDF', desc: 'فایل PDF را انتخاب کنید تا حجم آن کاهش یابد.', Icon: Minimize2, color: '#2ecc71', requiresParam: false },
  'EXTRACT_PAGES': { title: 'جداسازی صفحات PDF', desc: 'صفحاتی که می‌خواهید جدا شوند را وارد کنید.', Icon: FileOutput, color: '#9b59b6', requiresParam: true, paramPlaceholder: 'مثال: 1,2,3' },
  'REORDER_PAGES': { title: 'جابه‌جایی صفحات PDF', desc: 'فایل را انتخاب کنید تا وارد محیط ویرایش و جابه‌جایی شوید.', Icon: ArrowUpDown, color: '#1abc9c', requiresParam: false },
};

const AdvancedPdfScreen = ({ route, navigation }) => {
  const toolId = route.params?.toolId || 'MERGE_PDF';
  const config = ADVANCED_TOOLS_CONFIG[toolId];

  const [history, setHistory] = useState([]);
  const [savedItems, setSavedItems] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [toolParam, setToolParam] = useState('');

  // استیت‌های مربوط به پاپ‌آپ رمز عبور
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState(null);
  const [pdfPassword, setPdfPassword] = useState('');

  useEffect(() => { loadHistory(); }, [toolId]);
  const loadHistory = async () => { setHistory(await getToolHistory(toolId)); };

  const handleProcessPdf = async () => {
    if (config.requiresParam && !toolParam.trim()) {
      showWarning(`لطفاً ${config.paramPlaceholder} را وارد کنید.`);
      return;
    }

    try {
      const isMerge = toolId === 'MERGE_PDF';
      const urisArray = isMerge ? await FilePickerModule.pickPdf() : await FilePickerModule.pickPdf(); 
      
      let mainUri = '';
      let extraUris = [];

      if (Array.isArray(urisArray)) {
        mainUri = urisArray[0];
        extraUris = urisArray.slice(1);
      } else {
        mainUri = urisArray;
      }

      if (!mainUri) return;
      if (isMerge && extraUris.length === 0) {
        showWarning("برای ترکیب، لطفاً حداقل دو فایل PDF انتخاب کنید.");
        return;
      }

      setIsLoading(true);

      let resultPath;
      if (toolId === 'DELETE_PAGES' || toolId === 'REORDER_PAGES') {
        resultPath = await AdvancedPdfModule.editPdfPages(mainUri);
      } else if (toolId === 'ROTATE_PAGES') {
        resultPath = await AdvancedPdfModule.rotatePdfPagesVisual(mainUri);
      } else {
        resultPath = await AdvancedPdfModule.executeTool(
          toolId, 
          mainUri, 
          extraUris.length > 0 ? extraUris : null, 
          toolParam.trim()
        );
      }

      const stat = await ReactNativeBlobUtil.fs.stat(resultPath);
      const sizeStr = (stat.size / 1024).toFixed(1) + " KB";
      const outputFileName = `Kitayar_${toolId}_${Date.now()}.pdf`;
      
      await saveToolHistory(toolId, outputFileName, resultPath, sizeStr, 'PDF');
      loadHistory();
      
      showSuccess("پردازش فایل با موفقیت انجام شد.");
      
      // اگر ابزار رمزگذاری بود، رمز را پاک نمی‌کنیم تا برای مشاهده کپی بگیریم یا در ذهن کاربر بماند
      if (toolId !== 'ENCRYPT_PDF') setToolParam('');

    } catch (err) {
      if (err !== 'CANCELLED' && err?.code !== 'CANCELLED') {
        showError(err.message || "خطا در پردازش فایل PDF");
      }
    } finally {
      setIsLoading(false);
    }
  };

  // هندل کردن باز شدن نمایشگر PDF
  const handleViewPdf = (item) => {
    if (toolId === 'ENCRYPT_PDF') {
      setSelectedHistoryItem(item);
      setPdfPassword(''); // خالی کردن فیلد
      setPasswordModalVisible(true);
    } else {
      // هدایت به پی‌دی‌اف‌خوان نیتیو و جدید کیتایار
      navigation.navigate('PdfReaderScreen', { path: `file://${item.resultPath}` });
    }
  };

  const confirmViewPdf = () => {
    if (!pdfPassword.trim()) {
      showWarning("لطفاً رمز عبور را وارد کنید.");
      return;
    }
    setPasswordModalVisible(false);
    // هدایت به پی‌دی‌اف‌خوان نیتیو همراه با پسورد
    navigation.navigate('PdfReaderScreen', { 
      path: `file://${selectedHistoryItem.resultPath}`,
      password: pdfPassword 
    });
  };

  const handleDelete = (id) => {
    showConfirm({
      title: 'حذف از تاریخچه',
      message: 'آیا از حذف این مورد از تاریخچه اطمینان دارید؟',
      type: 'danger',
      confirmText: 'حذف',
      cancelText: 'انصراف',
      onConfirm: async () => {
        setHistory(await deleteToolHistory(toolId, id));
        showSuccess('آیتم با موفقیت حذف شد.');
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
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, padding: 16 }}>
        <View style={styles.actionBox}>
          <View style={styles.actionHeader}>
            <IconComponent color={config.color} size={35} />
            <Text style={styles.actionTitle}>{config.title}</Text>
          </View>
          <Text style={styles.actionDesc}>{config.desc}</Text>
          
          {config.requiresParam && (
            <TextInput
              style={styles.paramInput}
              placeholder={config.paramPlaceholder}
              value={toolParam}
              onChangeText={setToolParam}
              textAlign="center"
              keyboardType={toolId === 'SPLIT_PDF' || toolId === 'ROTATE_PAGES' ? 'numeric' : 'default'}
              secureTextEntry={toolId === 'ENCRYPT_PDF'}
            />
          )}

          <TouchableOpacity 
            style={[styles.convertButton, { backgroundColor: config.color }]} 
            onPress={handleProcessPdf} 
            disabled={isLoading}
          >
            {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.convertButtonText}>انتخاب فایل و پردازش</Text>}
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>تاریخچه خروجی‌ها</Text>
        <FlatList
          data={history}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 20 }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={styles.emptyText}>فایلی موجود نیست.</Text>}
          renderItem={({ item }) => (
            <View style={styles.historyCard}>
              <TouchableOpacity style={styles.absoluteDeleteBtn} onPress={() => handleDelete(item.id)}>
                <Trash2 color="#e74c3c" size={18} />
              </TouchableOpacity>
              
              <View style={styles.historyContent}>
                <View style={[styles.iconWrapper, { backgroundColor: config.color + '15' }]}>
                  <FileText color={config.color} size={30} />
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
                
                {/* 👈 فراخوانی متد جدید برای باز کردن PDF */}
                <TouchableOpacity style={[styles.actionBtn, styles.viewBtn]} onPress={() => handleViewPdf(item)}>
                  <Eye color="#2ecc71" size={16} /><Text style={[styles.actionText, {color: '#2ecc71'}]}>مشاهده</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />

        {/* 👈 پاپ‌آپ گرفتن رمز عبور */}
        <Modal visible={passwordModalVisible} transparent animationType="fade" onRequestClose={() => setPasswordModalVisible(false)}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.modalOverlay}
          >
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Lock color="#c0392b" size={28} />
                <Text style={styles.modalTitle}>فایل رمزگذاری شده است</Text>
              </View>
              <Text style={styles.modalSubtitle}>برای باز کردن این فایل باید رمز عبور آن را وارد کنید:</Text>
              
              <TextInput
                style={styles.modalInput}
                placeholder="رمز عبور..."
                secureTextEntry
                value={pdfPassword}
                onChangeText={setPdfPassword}
                textAlign="center"
              />
              
              <View style={styles.modalActions}>
                <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#95a5a6' }]} onPress={() => setPasswordModalVisible(false)}>
                  <Text style={styles.modalBtnText}>لغو</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalBtn, { backgroundColor: '#2ecc71' }]} onPress={confirmViewPdf}>
                  <Text style={styles.modalBtnText}>باز کردن فایل</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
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
  actionDesc: { fontSize: 13, color: '#7f8c8d', textAlign: 'center', marginBottom: 15, lineHeight: 22 },
  paramInput: { backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: '#dcdde1', borderRadius: 10, height: 50, marginBottom: 15, fontSize: 15, color: '#2c3e50' },
  convertButton: { padding: 15, borderRadius: 10, alignItems: 'center' },
  convertButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  
  sectionTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 15, textAlign: 'right', color: '#333' },
  emptyText: { textAlign: 'center', color: '#95a5a6', marginTop: 20 },
  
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

  // استایل‌های پاپ‌آپ (Modal) رمز عبور
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '85%', backgroundColor: '#fff', padding: 25, borderRadius: 15, elevation: 5 },
  modalHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', marginBottom: 10, gap: 10 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#c0392b' },
  modalSubtitle: { fontSize: 13, color: '#7f8c8d', textAlign: 'center', marginBottom: 20 },
  modalInput: { backgroundColor: '#f8f9fa', borderWidth: 1, borderColor: '#bdc3c7', borderRadius: 8, height: 50, fontSize: 16, marginBottom: 20, color: '#2c3e50' },
  modalActions: { flexDirection: 'row-reverse', gap: 10 },
  modalBtn: { flex: 1, padding: 12, borderRadius: 8, alignItems: 'center' },
  modalBtnText: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
});

export default AdvancedPdfScreen;